<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use PHPUnit\Framework\Attributes\After;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\AssertionFailedError;
use Psr\Log\LoggerInterface;
use ReflectionClass;
use ReflectionMethod;
use RuntimeException;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Dev\SapphireTest;

class ProbeLogAssertionsTest extends SapphireTest
{
    use ProbeLogAssertions;

    protected $usesDatabase = false;

    private function writeLog(string $level, string $message): void
    {
        Probe::write('log', $level, ['message' => $message, 'channel' => 'probe-test']);
    }

    private function catchFailureMessage(): ?string
    {
        try {
            $this->assertNoUnexpectedProbeLines();
        } catch (AssertionFailedError $error) {
            return $error->getMessage();
        }
        return null;
    }

    public static function provideUnexpectedLevelFails(): array
    {
        return [
            'warning' => ['level' => 'warning'],
            'error' => ['level' => 'error'],
            'critical' => ['level' => 'critical'],
        ];
    }

    #[DataProvider('provideUnexpectedLevelFails')]
    public function testUnexpectedLevelFails(string $level): void
    {
        $this->writeLog($level, 'probe assertions unexpected line');
        $message = $this->catchFailureMessage();
        Probe::startCollecting();
        $this->assertNotNull($message);
        $this->assertStringContainsString('probe assertions unexpected line', $message);
    }

    public function testLogLinesBreakStopsTheUnexpectedLineCheck(): void
    {
        $original = getenv('SS_JIG_SABOTAGE');
        putenv('SS_JIG_SABOTAGE=log-lines');
        try {
            $this->writeLog('warning', 'probe assertions sabotage line');
            $message = $this->catchFailureMessage();
            Probe::startCollecting();
            $this->assertNull($message);
        } finally {
            putenv($original === false ? 'SS_JIG_SABOTAGE' : 'SS_JIG_SABOTAGE=' . $original);
        }
    }

    public function testExceptionLineFails(): void
    {
        Probe::exception(new RuntimeException('probe assertions boom'));
        $message = $this->catchFailureMessage();
        Probe::startCollecting();
        $this->assertNotNull($message);
        $this->assertStringContainsString('probe assertions boom', $message);
    }

    public function testMatchingExpectationCoversLine(): void
    {
        $this->writeLog('warning', 'probe assertions expected warning 42');
        $this->expectProbeLog('warning', '/expected warning \d+$/');
        $this->assertNoUnexpectedProbeLines();
        $this->addToAssertionCount(1);
        $this->expectProbeLog('warning', '/expected warning \d+$/');
    }

    public function testExpectationLevelMustMatch(): void
    {
        $this->writeLog('warning', 'probe assertions level mismatch');
        $this->expectProbeLog('error', '/level mismatch/');
        $message = $this->catchFailureMessage();
        Probe::startCollecting();
        $this->assertNotNull($message);
        $this->assertStringContainsString('probe assertions level mismatch', $message);
    }

    public function testNonMatchingPatternLeavesLineUnexpected(): void
    {
        $this->writeLog('warning', 'probe assertions real text');
        $this->expectProbeLog('warning', '/some other text/');
        $message = $this->catchFailureMessage();
        Probe::startCollecting();
        $this->assertNotNull($message);
        $this->assertStringContainsString('probe assertions real text', $message);
    }

    public function testExceptionLineMatchesOnClassAndMessage(): void
    {
        Probe::exception(new RuntimeException('probe assertions caught'));
        $this->expectProbeLog('error', '/^RuntimeException: probe assertions caught$/');
        $this->assertNoUnexpectedProbeLines();
        $this->addToAssertionCount(1);
        Probe::startCollecting();
    }

    public function testInfoDebugAndNoticeLinesNeverFail(): void
    {
        Probe::write('request', 'info', ['method' => 'GET', 'url' => '/x', 'route' => '/x', 'status' => 500]);
        Probe::event('probe-test-event', [], 'debug');
        Probe::write('deprecation', 'notice', ['message' => 'probe old api', 'frame' => null]);
        $this->writeLog('info', 'probe info log');
        $this->assertNoUnexpectedProbeLines();
        $this->addToAssertionCount(1);
    }

    public function testMessageListsOnlyUnexpectedLines(): void
    {
        $this->writeLog('warning', 'probe assertions covered line');
        $this->writeLog('error', 'probe assertions first stray');
        $this->writeLog('warning', 'probe assertions second stray');
        $this->expectProbeLog('warning', '/covered line/');
        $message = $this->catchFailureMessage();
        Probe::startCollecting();
        $this->assertNotNull($message);
        $this->assertStringContainsString('probe assertions first stray', $message);
        $this->assertStringContainsString('probe assertions second stray', $message);
        $this->assertStringNotContainsString('probe assertions covered line', $message);
    }

    public function testCheckClearsExpectations(): void
    {
        $this->writeLog('warning', 'probe assertions once');
        $this->expectProbeLog('warning', '/once/');
        $this->assertNoUnexpectedProbeLines();
        $message = $this->catchFailureMessage();
        Probe::startCollecting();
        $this->assertNotNull($message);
        $this->assertStringContainsString('probe assertions once', $message);
    }

    public function testAfterMethodRunsTheCheck(): void
    {
        $methods = array_filter(
            (new ReflectionClass(ProbeLogAssertions::class))->getMethods(),
            fn ($method) => $method->getAttributes(After::class) !== []
        );
        $this->assertCount(1, $methods);
        $this->writeLog('warning', 'probe assertions after hook');
        $message = null;
        try {
            (new ReflectionMethod($this, array_values($methods)[0]->getName()))->invoke($this);
        } catch (AssertionFailedError $error) {
            $message = $error->getMessage();
        }
        Probe::startCollecting();
        $this->assertNotNull($message);
        $this->assertStringContainsString('probe assertions after hook', $message);
    }

    public function testLoggerWarningIsCaught(): void
    {
        Injector::inst()->get(LoggerInterface::class)->warning('probe assertions via logger');
        $message = $this->catchFailureMessage();
        Probe::startCollecting();
        $this->assertNotNull($message);
        $this->assertStringContainsString('probe assertions via logger', $message);
    }
}
