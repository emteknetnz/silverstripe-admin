<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Environment;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Kernel;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;

class ProbeTest extends SapphireTest
{
    protected $usesDatabase = false;

    private const TIME_PATTERN = '/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/';

    private string $logName = '';

    protected function setUp(): void
    {
        parent::setUp();
        Probe::startCollecting();
    }

    protected function tearDown(): void
    {
        Probe::stopCollecting();
        if ($this->logName !== '' && file_exists($this->logPath())) {
            unlink($this->logPath());
        }
        DBDatetime::clear_mock_now();
        parent::tearDown();
    }

    private function useUniqueLogName(): void
    {
        $this->logName = 'phpunit-probe-' . bin2hex(random_bytes(4));
        Environment::setEnv('SS_PROBE_LOG', $this->logName);
    }

    private function logPath(): string
    {
        return BASE_PATH . '/jig/.state/probe/' . $this->logName . '.jsonl';
    }

    /**
     * Opens a request with no member logged in, as an earlier test may have left one.
     */
    private function beginRequest(HTTPRequest $request): string
    {
        Security::setCurrentUser(null);
        return Probe::beginRequest($request);
    }

    private function requestLine(string $path, array $getVars = []): array
    {
        $this->beginRequest(new HTTPRequest('GET', $path, $getVars));
        Probe::endRequest(200);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        return $lines[0];
    }

    public function testRequestLineHasNoRoleAfterAMemberLoggedIn(): void
    {
        Security::setCurrentUser(Member::create(['Email' => 'jig-editor@example.com']));
        $this->assertNotNull(Security::getCurrentUser());
        $line = $this->requestLine('admin');
        $this->assertSame('none', $line['role'] ?? 'none');
    }

    public static function provideBatchAnswerRecordsItsErrorCodes(): array
    {
        return [
            'batch operation' => [
                'body' => [
                    'items' => [],
                    'removed' => [],
                    'errors' => [
                        ['type' => 'error', 'code' => 'operation_failed', 'value' => 'The action failed.', 'id' => 4],
                        ['type' => 'error', 'code' => 'not_found', 'value' => 'Not found.', 'id' => 5],
                    ],
                ],
                'expected' => ['operation_failed', 'not_found'],
            ],
            'list batch' => [
                'body' => [
                    'items' => [['ID' => 12]],
                    'errors' => [
                        ['type' => 'error', 'code' => 'edit_conflict', 'value' => 'Changed elsewhere.', 'index' => 1, 'id' => 14],
                    ],
                ],
                'expected' => ['edit_conflict'],
            ],
            'item without a string code is skipped' => [
                'body' => [
                    'items' => [],
                    'removed' => [],
                    'errors' => [
                        ['type' => 'error', 'code' => 5, 'value' => 'x', 'id' => 1],
                        'not an item',
                        ['type' => 'error', 'code' => 'forbidden', 'value' => 'No.', 'id' => 2],
                    ],
                ],
                'expected' => ['forbidden'],
            ],
        ];
    }

    #[DataProvider('provideBatchAnswerRecordsItsErrorCodes')]
    public function testBatchAnswerRecordsItsErrorCodes(array $body, array $expected): void
    {
        $request = new HTTPRequest('POST', 'admin/api/jig/records:publish');
        $this->beginRequest($request);
        Probe::recordResponse($request, HTTPResponse::create(json_encode($body), 200));
        Probe::endRequest(200);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $this->assertSame($expected, $lines[0]['errorCodes'] ?? null);
        $this->assertSame(200, $lines[0]['status']);
    }

    public static function provideAnswerWithoutBatchErrorsRecordsNoCodes(): array
    {
        return [
            'batch with no errors' => [
                'status' => 200,
                'body' => '{"items":[{"ID":1}],"removed":[],"errors":[]}',
            ],
            'record body' => [
                'status' => 200,
                'body' => '{"ID":1,"Title":"Home"}',
            ],
            'not JSON' => [
                'status' => 200,
                'body' => 'ok',
            ],
            'errors key that is not a list' => [
                'status' => 200,
                'body' => '{"items":[],"errors":"none"}',
            ],
            'created answer with errors' => [
                'status' => 201,
                'body' => '{"items":[],"errors":[{"type":"error","code":"not_found","value":"x"}]}',
            ],
        ];
    }

    #[DataProvider('provideAnswerWithoutBatchErrorsRecordsNoCodes')]
    public function testAnswerWithoutBatchErrorsRecordsNoCodes(int $status, string $body): void
    {
        $request = new HTTPRequest('POST', 'admin/api/jig/records:publish');
        $this->beginRequest($request);
        Probe::recordResponse($request, HTTPResponse::create($body, $status));
        Probe::endRequest($status);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $this->assertArrayNotHasKey('errorCodes', $lines[0]);
    }

    public function testWriteAddsCommonFields(): void
    {
        Probe::write('custom', 'warning', ['a' => 1, 'b' => 'x']);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $line = $lines[0];
        $this->assertSame('custom', $line['type']);
        $this->assertSame('warning', $line['level']);
        $this->assertTrue(array_key_exists('rid', $line));
        $this->assertNull($line['rid']);
        $this->assertSame(1, $line['a']);
        $this->assertSame('x', $line['b']);
        $this->assertMatchesRegularExpression(self::TIME_PATTERN, $line['t']);
    }

    public function testTimeIsWallClockNotMockedDatetime(): void
    {
        DBDatetime::set_mock_now('2000-01-01 00:00:00');
        Probe::write('custom', 'info', []);
        $t = Probe::collected()[0]['t'];
        $this->assertMatchesRegularExpression(self::TIME_PATTERN, $t);
        $this->assertStringStartsNotWith('2000-', $t);
        $this->assertLessThanOrEqual(60, abs(strtotime(substr($t, 0, 19) . 'Z') - time()));
    }

    public function testEvent(): void
    {
        Probe::event('cache-miss', ['key' => 'abc']);
        Probe::event('slow', ['n' => 2], 'warning');
        $lines = Probe::collected();
        $this->assertCount(2, $lines);
        $this->assertSame('event', $lines[0]['type']);
        $this->assertSame('debug', $lines[0]['level']);
        $this->assertSame('cache-miss', $lines[0]['name']);
        $this->assertSame(['key' => 'abc'], $lines[0]['data']);
        $this->assertNull($lines[0]['rid']);
        $this->assertSame('event', $lines[1]['type']);
        $this->assertSame('warning', $lines[1]['level']);
        $this->assertSame('slow', $lines[1]['name']);
        $this->assertSame(['n' => 2], $lines[1]['data']);
    }

    public function testException(): void
    {
        $e = new RuntimeException('boom');
        $line = __LINE__ - 1;
        Probe::exception($e);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $this->assertSame('exception', $lines[0]['type']);
        $this->assertSame('error', $lines[0]['level']);
        $this->assertSame('RuntimeException', $lines[0]['class']);
        $this->assertSame('boom', $lines[0]['message']);
        $this->assertNull($lines[0]['rid']);
        $this->assertSame('vendor/silverstripe/admin/tests/php/Dev/Probe/ProbeTest.php:' . $line, $lines[0]['frame']);
    }

    public function testRequestContextCarriesIdOnEveryLine(): void
    {
        $this->assertNull(Probe::requestId());
        $id = $this->beginRequest(new HTTPRequest('GET', 'admin', []));
        Probe::write('custom', 'info', []);
        Probe::event('e');
        Probe::exception(new RuntimeException('x'));
        $duringRequest = Probe::requestId();
        Probe::endRequest(200);
        Probe::event('after');
        $this->assertMatchesRegularExpression('/^[0-9a-f]{16}$/', $id);
        $this->assertSame($id, $duringRequest);
        $this->assertNull(Probe::requestId());
        $lines = Probe::collected();
        $this->assertSame(['custom', 'event', 'exception', 'request', 'event'], array_column($lines, 'type'));
        $this->assertSame([$id, $id, $id, $id, null], array_column($lines, 'rid'));
    }

    public function testEndRequestWritesRequestLine(): void
    {
        $id = $this->beginRequest(new HTTPRequest('POST', 'admin/pages/edit/12', ['x' => '1']));
        usleep(20000);
        Probe::endRequest(201);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $line = $lines[0];
        $this->assertSame('request', $line['type']);
        $this->assertSame('info', $line['level']);
        $this->assertSame($id, $line['rid']);
        $this->assertSame('POST', $line['method']);
        $this->assertSame('/admin/pages/edit/12?x=1', $line['url']);
        $this->assertSame('/admin/pages/edit/{id}', $line['route']);
        $this->assertSame(201, $line['status']);
        $this->assertIsNumeric($line['ms']);
        $this->assertGreaterThanOrEqual(20.0, $line['ms']);
        $this->assertEquals(round($line['ms'], 1), $line['ms']);
        $this->assertIsInt($line['peakMemory']);
        $this->assertGreaterThan(0, $line['peakMemory']);
        $this->assertSame(0, $line['queryCount']);
        $this->assertSame([], $line['queries']);
        $this->assertSame([], $line['notes']);
    }

    public static function provideRouteTemplate(): array
    {
        return [
            'digit segment and query string' => [
                'path' => 'admin/pages/edit/12',
                'getVars' => ['x' => '1'],
                'expectedUrl' => '/admin/pages/edit/12?x=1',
                'expectedRoute' => '/admin/pages/edit/{id}',
            ],
            'no digit segment' => [
                'path' => 'admin',
                'getVars' => [],
                'expectedUrl' => '/admin',
                'expectedRoute' => '/admin',
            ],
            'mixed segments stay' => [
                'path' => 'admin/v2/12a/34',
                'getVars' => [],
                'expectedUrl' => '/admin/v2/12a/34',
                'expectedRoute' => '/admin/v2/12a/{id}',
            ],
            'front page' => [
                'path' => '',
                'getVars' => [],
                'expectedUrl' => '/',
                'expectedRoute' => '/',
            ],
        ];
    }

    #[DataProvider('provideRouteTemplate')]
    public function testRouteTemplate(string $path, array $getVars, string $expectedUrl, string $expectedRoute): void
    {
        $line = $this->requestLine($path, $getVars);
        $this->assertSame($expectedUrl, $line['url']);
        $this->assertSame($expectedRoute, $line['route']);
    }

    public function testQueryIsStoredOnOpenRequest(): void
    {
        $this->beginRequest(new HTTPRequest('GET', 'admin', []));
        Probe::query('SELECT 1', 1.25, 'app/src/Page.php:10');
        Probe::query('SELECT 2', 0.5, 'app/src/Page.php:11');
        Probe::endRequest(200);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $this->assertSame(2, $lines[0]['queryCount']);
        $this->assertCount(2, $lines[0]['queries']);
        $this->assertSame('SELECT 1', $lines[0]['queries'][0]['sql']);
        $this->assertSame('app/src/Page.php:10', $lines[0]['queries'][0]['caller']);
        $this->assertEqualsWithDelta(1.25, $lines[0]['queries'][0]['ms'], 0.1);
        $this->assertSame('SELECT 2', $lines[0]['queries'][1]['sql']);
        $this->assertSame('app/src/Page.php:11', $lines[0]['queries'][1]['caller']);
        $this->assertEqualsWithDelta(0.5, $lines[0]['queries'][1]['ms'], 0.1);
    }

    public function testSummaryFillsNotesAndOverridesRoute(): void
    {
        $this->beginRequest(new HTTPRequest('GET', 'admin/pages/edit/12', []));
        Probe::setSummary('resolver', 'PageResolver');
        Probe::addToSummary('forms', 'EditForm');
        Probe::addToSummary('forms', 'SettingsForm');
        Probe::setSummary('resolver', 'PageResolver2');
        Probe::setSummary('route', '/admin/api/pages/{id}');
        Probe::endRequest(200);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $this->assertSame('PageResolver2', $lines[0]['notes']['resolver']);
        $this->assertSame(['EditForm', 'SettingsForm'], $lines[0]['notes']['forms']);
        $this->assertSame('/admin/api/pages/{id}', $lines[0]['route']);
    }

    public function testNoOpsWithNoOpenRequest(): void
    {
        Probe::setSummary('a', 1);
        Probe::addToSummary('b', 2);
        Probe::query('SELECT 1', 1.0, 'app/x.php:1');
        Probe::endRequest(200);
        $this->assertSame([], Probe::collected());
        $line = $this->requestLine('admin');
        $this->assertSame([], $line['notes']);
        $this->assertSame(0, $line['queryCount']);
        $this->assertSame([], $line['queries']);
    }

    public static function provideFirstProjectFrame(): array
    {
        $skipped = [
            ['file' => BASE_PATH . '/vendor/silverstripe/framework/src/ORM/DataList.php', 'line' => 100],
            ['file' => BASE_PATH . '/vendor/silverstripe/admin/code/Dev/Probe/Probe.php', 'line' => 20],
            ['file' => BASE_PATH . '/vendor/silverstripe/versioned/src/ORM/VersionedQuery.php', 'line' => 3],
            ['file' => BASE_PATH . '/vendor/symfony/console/Application.php', 'line' => 4],
            ['file' => BASE_PATH . '/vendor/monolog/monolog/src/Logger.php', 'line' => 5],
            ['file' => BASE_PATH . '/vendor/phpunit/phpunit/src/Framework/TestCase.php', 'line' => 6],
            ['function' => 'array_map'],
        ];
        return [
            'first project frame wins' => [
                'trace' => [
                    ...$skipped,
                    ['file' => BASE_PATH . '/app/src/Page.php', 'line' => 42],
                    ['file' => BASE_PATH . '/app/src/Other.php', 'line' => 1],
                ],
                'expected' => 'app/src/Page.php:42',
            ],
            'versioned outside src/ORM is project code' => [
                'trace' => [
                    ...$skipped,
                    ['file' => BASE_PATH . '/vendor/silverstripe/versioned/src/Versioned.php', 'line' => 7],
                ],
                'expected' => 'vendor/silverstripe/versioned/src/Versioned.php:7',
            ],
            'admin outside code/Dev/Probe is project code' => [
                'trace' => [
                    ...$skipped,
                    ['file' => BASE_PATH . '/vendor/silverstripe/admin/code/LeftAndMain.php', 'line' => 8],
                ],
                'expected' => 'vendor/silverstripe/admin/code/LeftAndMain.php:8',
            ],
            'only skipped frames' => [
                'trace' => $skipped,
                'expected' => null,
            ],
            'empty trace' => [
                'trace' => [],
                'expected' => null,
            ],
        ];
    }

    #[DataProvider('provideFirstProjectFrame')]
    public function testFirstProjectFrame(array $trace, ?string $expected): void
    {
        $this->assertSame($expected, Probe::firstProjectFrame($trace));
    }

    public function testCollectingModeReturnsLinesAndRestartEmptiesTheBuffer(): void
    {
        $this->useUniqueLogName();
        Probe::write('custom', 'info', ['n' => 1]);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $this->assertSame(1, $lines[0]['n']);
        Probe::startCollecting();
        Probe::write('custom', 'info', ['n' => 2]);
        $lines = Probe::collected();
        $this->assertCount(1, $lines);
        $this->assertSame(2, $lines[0]['n']);
    }

    public function testLinesAreAppendedToLogFile(): void
    {
        Probe::stopCollecting();
        $this->useUniqueLogName();
        Probe::event('first');
        $this->assertFileExists($this->logPath());
        $this->beginRequest(new HTTPRequest('GET', 'admin', []));
        Probe::endRequest(200);
        $content = file_get_contents($this->logPath());
        $this->assertStringEndsWith("\n", $content);
        $rows = explode("\n", rtrim($content, "\n"));
        $this->assertCount(2, $rows);
        $this->assertSame('event', json_decode($rows[0], true)['type']);
        $this->assertSame('request', json_decode($rows[1], true)['type']);
        $this->assertStringContainsString('"data":{}', $rows[0]);
        $this->assertStringContainsString('"notes":{}', $rows[1]);
        Probe::event('third', ['k' => 'v']);
        $after = explode("\n", rtrim(file_get_contents($this->logPath()), "\n"));
        $this->assertCount(3, $after);
        $this->assertSame($rows[0], $after[0]);
        $this->assertSame($rows[1], $after[1]);
        $third = json_decode($after[2], true);
        $this->assertSame('third', $third['name']);
        $this->assertSame(['k' => 'v'], $third['data']);
    }

    public static function provideLogName(): array
    {
        return [
            'valid with digits and dashes' => ['value' => 'e0d-1-jig', 'expected' => 'e0d-1-jig'],
            'valid short' => ['value' => 'run2', 'expected' => 'run2'],
            'empty' => ['value' => '', 'expected' => 'dev'],
            'uppercase' => ['value' => 'Run', 'expected' => 'dev'],
            'underscore' => ['value' => 'bad_name', 'expected' => 'dev'],
            'path traversal' => ['value' => '../etc', 'expected' => 'dev'],
            'space' => ['value' => 'a b', 'expected' => 'dev'],
        ];
    }

    #[DataProvider('provideLogName')]
    public function testLogName(string $value, string $expected): void
    {
        Environment::setEnv('SS_PROBE_LOG', $value);
        $this->assertSame($expected, Probe::logName());
    }

    public function testEveryMethodIsNoOpOutsideDev(): void
    {
        $this->useUniqueLogName();
        $kernel = Injector::inst()->get(Kernel::class);
        try {
            $kernel->setEnvironment('live');
            Probe::write('custom', 'error', []);
            Probe::event('e');
            Probe::exception(new RuntimeException('x'));
            $this->beginRequest(new HTTPRequest('GET', 'admin', []));
            Probe::setSummary('a', 1);
            Probe::query('SELECT 1', 1.0, 'app/x.php:1');
            Probe::endRequest(200);
            Probe::stopCollecting();
            Probe::write('custom', 'error', []);
        } finally {
            $kernel->setEnvironment('dev');
        }
        $this->assertNull(Probe::requestId());
        $this->assertSame([], Probe::collected());
        $this->assertFileDoesNotExist($this->logPath());
    }
}
