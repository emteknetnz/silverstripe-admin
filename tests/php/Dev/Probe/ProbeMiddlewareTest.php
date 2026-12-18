<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Dev\Probe\ProbeMiddleware;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Kernel;
use SilverStripe\Dev\FunctionalTest;
use SilverStripe\Security\Member;

class ProbeMiddlewareTest extends FunctionalTest
{
    protected $usesDatabase = true;

    private const ID_PATTERN = '/^[0-9a-f]{16}$/';

    protected function setUp(): void
    {
        parent::setUp();
        Director::config()->set('rules', ['probe-middleware-test' => ProbeMiddlewareTestController::class]);
        Probe::startCollecting();
    }

    protected function tearDown(): void
    {
        Probe::stopCollecting();
        parent::tearDown();
    }

    private function linesOfType(string $type): array
    {
        return array_values(array_filter(Probe::collected(), fn ($line) => $line['type'] === $type));
    }

    public function testRequestGetsIdHeaderAndRequestLine(): void
    {
        $response = $this->get('probe-middleware-test/item/42?x=1');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertMatchesRegularExpression(self::ID_PATTERN, $response->getHeader('X-Request-Id'));
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame($response->getHeader('X-Request-Id'), $lines[0]['rid']);
        $this->assertSame(200, $lines[0]['status']);
        $this->assertSame('GET', $lines[0]['method']);
        $this->assertSame('/probe-middleware-test/item/42?x=1', $lines[0]['url']);
        $this->assertSame('/probe-middleware-test/item/{id}', $lines[0]['route']);
        $this->assertSame('info', $lines[0]['level']);
        $this->assertNull(Probe::requestId());
    }

    public static function provideValidIncomingIdIsKept(): array
    {
        return [
            'lower boundary' => ['incoming' => 'Ab-12345'],
            'mixed case with dashes' => ['incoming' => 'browser-REQ-0001'],
            'upper boundary' => ['incoming' => str_repeat('a', 64)],
        ];
    }

    #[DataProvider('provideValidIncomingIdIsKept')]
    public function testValidIncomingIdIsKept(string $incoming): void
    {
        $response = $this->get('probe-middleware-test/item/1', null, ['X-Request-Id' => $incoming]);
        $this->assertSame($incoming, $response->getHeader('X-Request-Id'));
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame($incoming, $lines[0]['rid']);
    }

    public static function provideInvalidIncomingIdIsReplaced(): array
    {
        return [
            'too short' => ['incoming' => 'Ab-1234'],
            'too long' => ['incoming' => str_repeat('a', 65)],
            'underscore' => ['incoming' => 'bad_id_value'],
            'spaces' => ['incoming' => 'bad id value'],
        ];
    }

    #[DataProvider('provideInvalidIncomingIdIsReplaced')]
    public function testInvalidIncomingIdIsReplaced(string $incoming): void
    {
        $response = $this->get('probe-middleware-test/item/1', null, ['X-Request-Id' => $incoming]);
        $this->assertMatchesRegularExpression(self::ID_PATTERN, $response->getHeader('X-Request-Id'));
        $this->assertNotSame($incoming, $response->getHeader('X-Request-Id'));
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame($response->getHeader('X-Request-Id'), $lines[0]['rid']);
    }

    public function testErrorStatusIsKeptInRequestLine(): void
    {
        $response = $this->get('probe-middleware-test/missing');
        $this->assertSame(404, $response->getStatusCode());
        $this->assertMatchesRegularExpression(self::ID_PATTERN, $response->getHeader('X-Request-Id'));
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame(404, $lines[0]['status']);
        $this->assertSame($response->getHeader('X-Request-Id'), $lines[0]['rid']);
        $this->assertCount(0, $this->linesOfType('exception'));
    }

    public function testEscapingExceptionIsLoggedAndRethrown(): void
    {
        $thrown = null;
        try {
            $this->get('probe-middleware-test/fail');
        } catch (RuntimeException $exception) {
            $thrown = $exception;
        }
        $this->assertNotNull($thrown);
        $this->assertSame('probe middleware test failure', $thrown->getMessage());
        $exceptionLines = $this->linesOfType('exception');
        $requestLines = $this->linesOfType('request');
        $this->assertCount(1, $exceptionLines);
        $this->assertCount(1, $requestLines);
        $this->assertSame('RuntimeException', $exceptionLines[0]['class']);
        $this->assertSame('probe middleware test failure', $exceptionLines[0]['message']);
        $this->assertSame('error', $exceptionLines[0]['level']);
        $this->assertMatchesRegularExpression(
            '#^vendor/silverstripe/admin/tests/php/Dev/Probe/ProbeMiddlewareTestController\.php:\d+$#',
            $exceptionLines[0]['frame']
        );
        $this->assertSame(500, $requestLines[0]['status']);
        $this->assertSame('/probe-middleware-test/fail', $requestLines[0]['route']);
        $this->assertMatchesRegularExpression(self::ID_PATTERN, $exceptionLines[0]['rid']);
        $this->assertSame($requestLines[0]['rid'], $exceptionLines[0]['rid']);
        $types = array_column(Probe::collected(), 'type');
        $this->assertLessThan(array_search('request', $types, true), array_search('exception', $types, true));
        $this->assertNull(Probe::requestId());
    }

    public function testEscapingExceptionKeepsTheRoleOnTheRequestLine(): void
    {
        $member = Member::create(['Email' => 'jig-editor@example.com']);
        $member->write();
        $this->logInAs($member);
        try {
            $this->get('probe-middleware-test/fail');
        } catch (RuntimeException) {
        }
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame(500, $lines[0]['status']);
        $this->assertSame('editor', $lines[0]['role'] ?? null);
    }

    public function testEscapingExceptionKeepsTheHeaderRoleOnTheRequestLine(): void
    {
        try {
            $this->get('probe-middleware-test/fail', null, ['X-Jig-Role' => 'anonymous']);
        } catch (RuntimeException) {
        }
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame(500, $lines[0]['status']);
        $this->assertSame('anonymous', $lines[0]['role'] ?? null);
    }

    public function testPassesThroughOutsideDev(): void
    {
        $expected = HTTPResponse::create('ok', 200);
        $kernel = Injector::inst()->get(Kernel::class);
        try {
            $kernel->setEnvironment('live');
            $response = (new ProbeMiddleware())->process(
                new HTTPRequest('GET', 'probe-middleware-test/item/1'),
                fn () => $expected
            );
        } finally {
            $kernel->setEnvironment('dev');
        }
        $this->assertSame($expected, $response);
        $this->assertNull($response->getHeader('X-Request-Id'));
        $this->assertSame([], Probe::collected());
        $this->assertNull(Probe::requestId());
    }

    public static function provideValidRoleIsRecorded(): array
    {
        return [
            'anonymous' => ['role' => 'anonymous'],
        ];
    }

    #[DataProvider('provideValidRoleIsRecorded')]
    public function testValidRoleIsRecorded(string $role): void
    {
        $response = $this->get('probe-middleware-test/item/1', null, ['X-Jig-Role' => $role]);
        $this->assertSame(200, $response->getStatusCode());
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame($role, $lines[0]['role'] ?? null);
    }

    public static function provideInvalidRoleIsLeftOut(): array
    {
        return [
            'unknown role' => ['role' => 'superuser'],
            'wrong case' => ['role' => 'Editor'],
            'empty' => ['role' => ''],
            'padded' => ['role' => ' editor'],
        ];
    }

    #[DataProvider('provideInvalidRoleIsLeftOut')]
    public function testInvalidRoleIsLeftOut(string $role): void
    {
        $response = $this->get('probe-middleware-test/item/1', null, ['X-Jig-Role' => $role]);
        $this->assertSame(200, $response->getStatusCode());
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertArrayNotHasKey('role', $lines[0]);
    }

    public function testHeaderRoleWinsOverTheLoggedInMember(): void
    {
        $member = Member::create(['Email' => 'jig-editor@example.com']);
        $member->write();
        $this->logInAs($member);
        $response = $this->get('probe-middleware-test/item/1', null, ['X-Jig-Role' => 'viewer']);
        $this->assertSame(200, $response->getStatusCode());
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame('viewer', $lines[0]['role'] ?? null);
    }

    public static function provideMemberRoleKeptWithoutAValidHeader(): array
    {
        return [
            'no header' => ['headers' => []],
            'unknown role' => ['headers' => ['X-Jig-Role' => 'superuser']],
            'wrong case' => ['headers' => ['X-Jig-Role' => 'Editor']],
            'empty' => ['headers' => ['X-Jig-Role' => '']],
            'padded' => ['headers' => ['X-Jig-Role' => ' editor']],
        ];
    }

    #[DataProvider('provideMemberRoleKeptWithoutAValidHeader')]
    public function testMemberRoleKeptWithoutAValidHeader(array $headers): void
    {
        $member = Member::create(['Email' => 'jig-editor@example.com']);
        $member->write();
        $this->logInAs($member);
        $response = $this->get('probe-middleware-test/item/1', null, $headers);
        $this->assertSame(200, $response->getStatusCode());
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame('editor', $lines[0]['role'] ?? null);
    }

    public function testErrorResponseRecordsItsErrorCodes(): void
    {
        $response = $this->get('probe-middleware-test/invalid');
        $this->assertSame(400, $response->getStatusCode());
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame(400, $lines[0]['status']);
        $this->assertSame(['first-code', 'second-code'], $lines[0]['errorCodes'] ?? null);
    }

    public function testNonJsonErrorAndMissingRoleHeaderLeaveBothFieldsOut(): void
    {
        $response = $this->get('probe-middleware-test/missing');
        $this->assertSame(404, $response->getStatusCode());
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertSame(404, $lines[0]['status']);
        $this->assertArrayNotHasKey('errorCodes', $lines[0]);
        $this->assertArrayNotHasKey('role', $lines[0]);
    }

    public function testErrorEnvelopeBelowStatus400RecordsNoErrorCodes(): void
    {
        $response = $this->get('probe-middleware-test/notAnError');
        $this->assertSame(200, $response->getStatusCode());
        $lines = $this->linesOfType('request');
        $this->assertCount(1, $lines);
        $this->assertArrayNotHasKey('errorCodes', $lines[0]);
    }
}
