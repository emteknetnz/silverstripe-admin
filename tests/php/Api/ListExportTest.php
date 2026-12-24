<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\ListTest\ListClosedRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListContextRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListFixtures;
use SilverStripe\Admin\Tests\Api\ListTest\ListFormQueryRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListHookedRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListNumberRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListSecuredRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListSingleton;
use SilverStripe\Admin\Tests\Api\ListTest\ListSubRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListTypedRecord;
use SilverStripe\Admin\Tests\Api\SudoModeTest\SudoRecord;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\SecurityToken;
use stdClass;

class ListExportTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        ...ListFixtures::CLASSES,
        SudoRecord::class,
    ];

    private const BASE = 'admin/api/list-test/';

    protected function setUp(): void
    {
        parent::setUp();
        ListFixtures::serve();
    }

    protected function tearDown(): void
    {
        DBDatetime::clear_mock_now();
        parent::tearDown();
    }

    private function createRecords(string $class, array $rows): void
    {
        foreach ($rows as $row) {
            $class::create($row)->write();
        }
    }

    private function createTitled(string $class, array $titles): void
    {
        $this->createRecords($class, array_map(fn (string $title) => ['Title' => $title], $titles));
    }

    private function export(string $resource, array|object|null $body, string $base = ListExportTest::BASE): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest('POST', $base . $resource . ':export', 'error', $body, ['X-SecurityID' => 'jig-token']);
    }

    private function csvRows(HTTPResponse $response): array
    {
        $this->assertStatus(200, $response);
        $body = (string) $response->getBody();
        $this->assertStringStartsWith("\xEF\xBB\xBF", $body);
        $text = substr($body, 3);
        $this->assertStringEndsWith("\r\n", $text);
        $lines = explode("\r\n", $text);
        array_pop($lines);
        return array_map(fn (string $line) => str_getcsv($line, ',', '"', ''), $lines);
    }

    private function titleColumn(HTTPResponse $response): array
    {
        return array_column(array_slice($this->csvRows($response), 1), 0);
    }

    private function rootColumnTitles(string $resource, string $module = 'list-test'): array
    {
        $response = $this->apiGet('admin/api', 'api-root');
        $this->assertStatus(200, $response);
        $root = json_decode((string) $response->getBody(), true);
        return array_column($root['modules'][$module]['resources'][$resource]['columns'], 'title');
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response, ?string $field = null): void
    {
        $this->assertStatus($status, $response);
        $this->assertStringStartsWith('application/json', (string) $response->getHeader('Content-Type'));
        $errors = json_decode((string) $response->getBody(), true)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        if ($field === null) {
            $this->assertArrayNotHasKey('field', $errors[0]);
        } else {
            $this->assertSame($field, $errors[0]['field']);
        }
    }

    private function queryCountOf(HTTPResponse $response): int
    {
        $id = $response->getHeader('X-Request-Id');
        foreach (Probe::collected() as $line) {
            if ($line['type'] === 'request' && ($line['rid'] ?? null) === $id) {
                return $line['queryCount'];
            }
        }
        $this->fail("No request line in the probe for request $id");
    }

    public function testExportAnswersColumnTitlesAsHeaderRowAndLightValuesAsRows(): void
    {
        $this->createRecords(ListRecord::class, [
            ['Title' => 'Alpha', 'Code' => 'K1', 'Rank' => 3],
            ['Title' => 'Bravo', 'Rank' => 7],
        ]);
        $this->actAs('administrator');
        $response = $this->export('records', new stdClass());
        $this->assertStatus(200, $response);
        $this->assertSame('text/csv; charset=utf-8', $response->getHeader('Content-Type'));
        $rows = $this->csvRows($response);
        $this->assertSame([['Title', 'Code', 'Rank'], ['Alpha', 'K1', '3'], ['Bravo', '', '7']], $rows);
        $this->assertSame($this->rootColumnTitles('records'), $rows[0]);
    }

    public function testExportWritesNumbersInDecimalBooleansAsOneAndZeroAndNullAsEmptyCell(): void
    {
        $this->createRecords(ListTypedRecord::class, [
            ['Title' => 'A', 'Code' => 'K1', 'Rank' => 7, 'IsActive' => true],
            ['Title' => 'B', 'Rank' => 0, 'IsActive' => false],
        ]);
        $this->actAs('administrator');
        $rows = $this->csvRows($this->export('typed-records', new stdClass()));
        $this->assertCount(3, $rows[0]);
        $this->assertSame($this->rootColumnTitles('typed-records'), $rows[0]);
        $this->assertSame([['K1', '7', '1'], ['', '0', '0']], array_slice($rows, 1));
    }

    public function testFileNameIsTheResourceNameAndTheCurrentTime(): void
    {
        DBDatetime::set_mock_now('2026-01-15 10:00:01');
        $this->createTitled(ListRecord::class, ['One']);
        $this->actAs('administrator');
        $response = $this->export('records', new stdClass());
        $this->assertStatus(200, $response);
        $this->assertSame('attachment; filename="records-2026-01-15-100001.csv"', $response->getHeader('Content-Disposition'));
    }

    public function testExportHoldsEveryRowUnpagedAndAnEmptyBodyIsTheSameAsAnEmptyObject(): void
    {
        $this->createTitled(ListRecord::class, array_map(fn (int $i) => sprintf('Row %02d', $i), range(1, 25)));
        $this->actAs('administrator');
        $withObject = $this->export('records', new stdClass());
        $withoutBody = $this->export('records', null);
        $rows = $this->csvRows($withObject);
        $this->assertCount(26, $rows);
        $this->assertSame(array_map(fn (int $i) => sprintf('Row %02d', $i), range(1, 25)), array_column(array_slice($rows, 1), 0));
        $this->assertCount(26, $this->csvRows($withoutBody));
        $this->assertSame((string) $withObject->getBody(), (string) $withoutBody->getBody());
    }

    public static function provideExportKeepsTheRequestedSort(): array
    {
        return [
            'descending title' => [
                'body' => ['sort' => '-Title'],
                'expected' => ['Charlie', 'Bravo', 'Alpha'],
            ],
            'ascending rank' => [
                'body' => ['sort' => 'Rank'],
                'expected' => ['Bravo', 'Charlie', 'Alpha'],
            ],
        ];
    }

    #[DataProvider('provideExportKeepsTheRequestedSort')]
    public function testExportKeepsTheRequestedSort(array $body, array $expected): void
    {
        $this->createRecords(ListRecord::class, [
            ['Title' => 'Bravo', 'Rank' => 2],
            ['Title' => 'Alpha', 'Rank' => 9],
            ['Title' => 'Charlie', 'Rank' => 5],
        ]);
        $this->actAs('administrator');
        $this->assertSame($expected, $this->titleColumn($this->export('records', $body)));
    }

    public static function provideExportKeepsTheSearchAndTheFilters(): array
    {
        return [
            'search in list keys' => [
                'body' => ['q' => 'pie'],
                'expected' => ['Apple pie', 'Banana'],
            ],
            'search outside list keys' => [
                'body' => ['q' => 'zebra'],
                'expected' => [],
            ],
            'filter' => [
                'body' => ['filter' => ['Rank:GreaterThan' => 2]],
                'expected' => ['Apple pie', 'Cherry'],
            ],
            'search and filter' => [
                'body' => ['q' => 'pie', 'filter' => ['Rank:GreaterThan' => 5]],
                'expected' => ['Apple pie'],
            ],
        ];
    }

    #[DataProvider('provideExportKeepsTheSearchAndTheFilters')]
    public function testExportKeepsTheSearchAndTheFilters(array $body, array $expected): void
    {
        $this->createRecords(ListRecord::class, [
            ['Title' => 'Apple pie', 'Code' => 'K1', 'Notes' => 'zebra', 'Rank' => 7],
            ['Title' => 'Banana', 'Code' => 'pie-9', 'Notes' => 'none', 'Rank' => 2],
            ['Title' => 'Cherry', 'Code' => 'K3', 'Notes' => 'none', 'Rank' => 3],
        ]);
        $this->actAs('administrator');
        $rows = $this->csvRows($this->export('records', $body));
        $this->assertSame(['Title', 'Code', 'Rank'], $rows[0]);
        $this->assertSame($expected, array_column(array_slice($rows, 1), 0));
    }

    public static function provideRowTheUserMayNotViewIsLeftOut(): array
    {
        return [
            'default hook' => [
                'class' => ListRecord::class,
                'resource' => 'records',
                'withSubRecord' => true,
            ],
            'filterApiViewable hook' => [
                'class' => ListHookedRecord::class,
                'resource' => 'hooked-records',
                'withSubRecord' => false,
            ],
        ];
    }

    #[DataProvider('provideRowTheUserMayNotViewIsLeftOut')]
    public function testRowTheUserMayNotViewIsLeftOut(string $class, string $resource, bool $withSubRecord): void
    {
        $this->createTitled($class, ['One', 'Hidden one', 'Two']);
        if ($withSubRecord) {
            $this->createTitled(ListSubRecord::class, ['Sub']);
        }
        $this->actAs('administrator');
        $this->assertSame(['One', 'Two'], $this->titleColumn($this->export($resource, new stdClass())));
    }

    public static function provideBadSortIsInvalidSort(): array
    {
        return [
            'unknown field' => ['body' => ['sort' => 'Nope']],
            'password field' => ['body' => ['sort' => '-Password']],
            'field outside the list' => ['body' => ['sort' => 'Secret']],
            'trailing comma' => ['body' => ['sort' => 'Title,']],
            'sort is not a string' => ['body' => ['sort' => ['Title']]],
        ];
    }

    #[DataProvider('provideBadSortIsInvalidSort')]
    public function testBadSortIsInvalidSort(array $body): void
    {
        $this->createTitled(ListRecord::class, ['One']);
        $this->actAs('administrator');
        $this->assertSingleError(400, 'invalid_sort', $this->export('records', $body));
    }

    public static function provideBadFilterOrSearchIsInvalidFilter(): array
    {
        return [
            'unknown filter field' => [
                'resource' => 'records',
                'body' => ['filter' => ['Nope' => 'x']],
            ],
            'unknown filter modifier' => [
                'resource' => 'records',
                'body' => ['filter' => ['Title:Nope' => 'x']],
            ],
            'password filter' => [
                'resource' => 'records',
                'body' => ['filter' => ['Password' => 'x']],
            ],
            'filter is not an object' => [
                'resource' => 'records',
                'body' => ['filter' => 'Apple'],
            ],
            'q is not a string' => [
                'resource' => 'records',
                'body' => ['q' => ['x']],
            ],
            'class with no string list key' => [
                'resource' => 'numbers',
                'body' => ['q' => 'One'],
            ],
        ];
    }

    #[DataProvider('provideBadFilterOrSearchIsInvalidFilter')]
    public function testBadFilterOrSearchIsInvalidFilter(string $resource, array $body): void
    {
        $this->createTitled(ListRecord::class, ['One']);
        $this->createRecords(ListNumberRecord::class, [['Title' => 'One', 'Rank' => 1]]);
        $this->actAs('administrator');
        $this->assertSingleError(400, 'invalid_filter', $this->export($resource, $body));
    }

    public static function provideOtherBodyKeyIsFieldNotWritable(): array
    {
        return [
            'limit' => [
                'body' => ['limit' => 10],
                'field' => 'limit',
            ],
            'offset' => [
                'body' => ['offset' => 0],
                'field' => 'offset',
            ],
            'record field' => [
                'body' => ['Title' => 'x'],
                'field' => 'Title',
            ],
            'unknown key wins over a bad sort' => [
                'body' => ['limit' => 10, 'sort' => 'Nope'],
                'field' => 'limit',
            ],
        ];
    }

    #[DataProvider('provideOtherBodyKeyIsFieldNotWritable')]
    public function testOtherBodyKeyIsFieldNotWritable(array $body, string $field): void
    {
        $this->createTitled(ListRecord::class, ['One']);
        $this->actAs('administrator');
        $this->assertSingleError(422, 'field_not_writable', $this->export('records', $body), $field);
    }

    public function testBodyThatIsNotAnObjectIsInvalidJson(): void
    {
        $this->createTitled(ListRecord::class, ['One']);
        $this->actAs('administrator');
        $this->assertSingleError(400, 'invalid_json', $this->export('records', []));
    }

    public static function provideExportAccess(): array
    {
        return [
            'anonymous' => [
                'role' => 'anonymous',
                'resource' => 'records',
                'status' => 401,
                'code' => 'unauthenticated',
            ],
            'no permissions on secured' => [
                'role' => 'no-permissions',
                'resource' => 'secured-records',
                'status' => 403,
                'code' => 'forbidden',
            ],
            'editor on closed' => [
                'role' => 'editor',
                'resource' => 'closed-records',
                'status' => 403,
                'code' => 'forbidden',
            ],
            'viewer on secured' => [
                'role' => 'viewer',
                'resource' => 'secured-records',
                'status' => 200,
                'code' => '',
            ],
            'administrator on closed' => [
                'role' => 'administrator',
                'resource' => 'closed-records',
                'status' => 200,
                'code' => '',
            ],
            'singleton has no export' => [
                'role' => 'administrator',
                'resource' => 'singleton',
                'status' => 404,
                'code' => 'not_found',
            ],
            'context only resource has no export' => [
                'role' => 'administrator',
                'resource' => 'context-records',
                'status' => 404,
                'code' => 'not_found',
            ],
        ];
    }

    #[DataProvider('provideExportAccess')]
    public function testExportAccess(string $role, string $resource, int $status, string $code): void
    {
        $this->createTitled(ListRecord::class, ['One']);
        $this->createTitled(ListSecuredRecord::class, ['One']);
        $this->createTitled(ListClosedRecord::class, ['One']);
        $this->createTitled(ListContextRecord::class, ['One']);
        ListSingleton::current();
        $this->actAs($role);
        $response = $this->export($resource, new stdClass());
        if ($status >= 400) {
            $this->assertSingleError($status, $code, $response);
        } else {
            $this->assertCount(2, $this->csvRows($response));
        }
    }

    public function testExportNeedsNoSudoMode(): void
    {
        $served = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        $served[] = ['class' => SudoRecord::class, 'module' => 'sudo-test', 'name' => 'records'];
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $served);
        $this->createTitled(SudoRecord::class, ['One']);
        $this->actAs('editor');
        $rows = $this->csvRows($this->export('records', new stdClass(), 'admin/api/sudo-test/'));
        $this->assertCount(2, $rows);
        $this->assertSame(['One'], $rows[1]);
    }

    public function testMissingCsrfHeaderIsRefused(): void
    {
        $this->createTitled(ListRecord::class, ['One']);
        $this->actAs('administrator');
        $this->assertSingleError(403, 'invalid_csrf_token', $this->apiPost('admin/api/list-test/records:export', 'error', new stdClass()));
    }

    public function testCellThatStartsLikeAFormulaGetsALeadingTabAndCommasAndQuotesRoundTrip(): void
    {
        $this->createRecords(ListRecord::class, [
            ['Title' => '=SUM(1,2)', 'Code' => '@cmd', 'Rank' => 1],
            ['Title' => 'Smith, "J"', 'Code' => '+1', 'Rank' => 2],
        ]);
        $this->actAs('administrator');
        $rows = $this->csvRows($this->export('records', new stdClass()));
        $this->assertSame([["\t=SUM(1,2)", "\t@cmd", '1'], ['Smith, "J"', "\t+1", '2']], array_slice($rows, 1));
    }

    public static function provideQueryCountDoesNotGrowWithRows(): array
    {
        return [
            'default hook' => [
                'class' => ListRecord::class,
                'resource' => 'records',
            ],
            'filterApiViewable hook' => [
                'class' => ListHookedRecord::class,
                'resource' => 'hooked-records',
            ],
            'form that queries' => [
                'class' => ListFormQueryRecord::class,
                'resource' => 'form-query-records',
            ],
        ];
    }

    #[DataProvider('provideQueryCountDoesNotGrowWithRows')]
    public function testQueryCountDoesNotGrowWithRows(string $class, string $resource): void
    {
        $this->createTitled($class, ['Row 0', 'Row 1']);
        $this->actAs('administrator');
        $this->export($resource, new stdClass());
        $small = $this->export($resource, new stdClass());
        $smallRows = $this->csvRows($small);
        $smallCount = $this->queryCountOf($small);
        $this->createTitled($class, array_map(fn (int $i) => "Row $i", range(2, 9)));
        $large = $this->export($resource, new stdClass());
        $largeRows = $this->csvRows($large);
        $largeCount = $this->queryCountOf($large);
        $this->assertCount(3, $smallRows);
        $this->assertCount(11, $largeRows);
        $this->assertGreaterThan(0, $smallCount);
        $this->assertSame($smallCount, $largeCount);
    }
}
