<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use ErrorException;
use PHPUnit\Framework\Attributes\DataProvider;
use Psr\Log\LoggerInterface;
use RuntimeException;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Dev\Probe\ProbeErrorHandler;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\Logging\ErrorHandler;
use SilverStripe\Logging\MonologErrorHandler;

class ProbeErrorHandlerTest extends SapphireTest
{
    protected $usesDatabase = false;

    private function linesOfType(string $type): array
    {
        return array_values(array_filter(Probe::collected(), fn (array $line) => $line['type'] === $type));
    }

    public static function provideWarningOrNoticeThrows(): array
    {
        return [
            'E_WARNING' => ['errno' => E_WARNING],
            'E_NOTICE' => ['errno' => E_NOTICE],
            'E_USER_WARNING' => ['errno' => E_USER_WARNING],
            'E_USER_NOTICE' => ['errno' => E_USER_NOTICE],
        ];
    }

    #[DataProvider('provideWarningOrNoticeThrows')]
    public function testWarningOrNoticeThrows(int $errno): void
    {
        try {
            ProbeErrorHandler::handleError($errno, 'probe handler test message', __FILE__, 123);
            $this->fail('Expected an ErrorException');
        } catch (ErrorException $e) {
            $this->assertSame('probe handler test message', $e->getMessage());
            $this->assertSame($errno, $e->getSeverity());
        }
        $this->assertSame([], $this->linesOfType('log'));
        $this->assertSame([], $this->linesOfType('deprecation'));
    }

    public function testWarningsBreakStopsTheHandlerThrowing(): void
    {
        $original = getenv('SS_JIG_SABOTAGE');
        putenv('SS_JIG_SABOTAGE=warnings');
        try {
            $result = ProbeErrorHandler::handleError(E_WARNING, 'probe handler sabotage message', __FILE__, 123);
            $this->assertIsBool($result);
        } finally {
            putenv($original === false ? 'SS_JIG_SABOTAGE' : 'SS_JIG_SABOTAGE=' . $original);
        }
    }

    public static function provideDeprecationIsCounted(): array
    {
        return [
            'E_DEPRECATED' => ['errno' => E_DEPRECATED],
            'E_USER_DEPRECATED' => ['errno' => E_USER_DEPRECATED],
        ];
    }

    #[DataProvider('provideDeprecationIsCounted')]
    public function testDeprecationIsCounted(int $errno): void
    {
        $line = __LINE__ + 1;
        $result = ProbeErrorHandler::handleError($errno, 'probe old api', __FILE__, __LINE__);
        $this->assertTrue($result);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $this->assertSame('deprecation', $lines[0]['type']);
        $this->assertSame('notice', $lines[0]['level']);
        $this->assertSame('probe old api', $lines[0]['message']);
        $this->assertSame('vendor/silverstripe/admin/tests/php/Dev/Probe/ProbeErrorHandlerTest.php:' . $line, $lines[0]['frame']);
        $this->assertNull($lines[0]['rid']);
        $this->assertArrayHasKey('t', $lines[0]);
    }

    public static function provideMaskedErrorIsIgnored(): array
    {
        return [
            'masked warning' => ['errno' => E_USER_WARNING],
            'masked deprecation' => ['errno' => E_USER_DEPRECATED],
        ];
    }

    #[DataProvider('provideMaskedErrorIsIgnored')]
    public function testMaskedErrorIsIgnored(int $errno): void
    {
        $old = error_reporting();
        try {
            error_reporting($old & ~$errno);
            $result = ProbeErrorHandler::handleError($errno, 'probe masked message', __FILE__, 1);
        } finally {
            error_reporting($old);
        }
        $this->assertFalse($result);
        $this->assertSame([], Probe::collected());
    }

    public function testUnownedErrorTypeIsIgnored(): void
    {
        $this->assertFalse(ProbeErrorHandler::handleError(E_USER_ERROR, 'probe user error', __FILE__, 1));
        $this->assertSame([], Probe::collected());
    }

    public function testAllowedWarningIsLoggedAndUnlistedStillThrows(): void
    {
        Config::modify()->set(ProbeErrorHandler::class, 'allowed_warnings', [
            ['pattern' => '/^probe allowed warning \d+$/', 'reason' => 'test'],
        ]);
        $result = ProbeErrorHandler::handleError(E_USER_WARNING, 'probe allowed warning 42', __FILE__, 1);
        $this->assertTrue($result);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $this->assertSame('log', $lines[0]['type']);
        $this->assertSame('warning', $lines[0]['level']);
        $this->assertSame('probe allowed warning 42', $lines[0]['message']);
        try {
            ProbeErrorHandler::handleError(E_USER_WARNING, 'probe other warning', __FILE__, 1);
            $this->fail('Expected an ErrorException');
        } catch (ErrorException $e) {
            $this->assertSame('probe other warning', $e->getMessage());
        }
        $this->assertCount(1, Probe::collected());
    }

    public function testErrorHandlerServiceIsTheProbeHandler(): void
    {
        $handler = Injector::inst()->get(ErrorHandler::class);
        $this->assertInstanceOf(ProbeErrorHandler::class, $handler);
        $this->assertInstanceOf(MonologErrorHandler::class, $handler);
    }

    public static function provideLoggerRecordIsCollected(): array
    {
        return [
            'warning' => ['method' => 'warning', 'level' => 'warning'],
            'error' => ['method' => 'error', 'level' => 'error'],
            'critical' => ['method' => 'critical', 'level' => 'critical'],
        ];
    }

    #[DataProvider('provideLoggerRecordIsCollected')]
    public function testLoggerRecordIsCollected(string $method, string $level): void
    {
        Injector::inst()->get(LoggerInterface::class)->$method('probe logged x');
        $lines = $this->linesOfType('log');
        $this->assertCount(1, $lines);
        $this->assertSame($level, $lines[0]['level']);
        $this->assertSame('probe logged x', $lines[0]['message']);
        $this->assertSame('error-log', $lines[0]['channel']);
        $this->assertArrayNotHasKey('exception', $lines[0]);
    }

    public static function provideLoggerRecordBelowWarningIsIgnored(): array
    {
        return [
            'info' => ['method' => 'info'],
            'notice' => ['method' => 'notice'],
            'debug' => ['method' => 'debug'],
        ];
    }

    #[DataProvider('provideLoggerRecordBelowWarningIsIgnored')]
    public function testLoggerRecordBelowWarningIsIgnored(string $method): void
    {
        Probe::event('probe-live');
        $this->assertCount(1, Probe::collected());
        Injector::inst()->get(LoggerInterface::class)->$method('probe quiet x');
        $this->assertCount(1, Probe::collected());
    }

    public function testLoggerRecordCarriesContextException(): void
    {
        $exception = new RuntimeException('probe context failure');
        Injector::inst()->get(LoggerInterface::class)->error('probe with exception', ['exception' => $exception]);
        $lines = $this->linesOfType('log');
        $this->assertCount(1, $lines);
        $this->assertSame('error', $lines[0]['level']);
        $this->assertSame('probe with exception', $lines[0]['message']);
        $this->assertSame(Probe::describeException($exception), $lines[0]['exception']);
    }
}
