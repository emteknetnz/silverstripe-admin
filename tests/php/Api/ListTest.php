<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Admin\Tests\Api\ListTest\ListClosedRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListContextRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListFixtures;
use SilverStripe\Admin\Tests\Api\ListTest\ListHookedRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListNumberRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListOwnerRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListPart;
use SilverStripe\Admin\Tests\Api\ListTest\ListRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListSecuredRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListSingleton;
use SilverStripe\Admin\Tests\Api\ListTest\ListSubRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListTypedRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListVersionedRecord;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;

class ListTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = ListFixtures::CLASSES;

    protected function setUp(): void
    {
        parent::setUp();
        ListFixtures::serve();
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function readList(string $url): array
    {
        $response = $this->apiGet($url, 'paged-list');
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    private function listTitles(array $body): array
    {
        return array_column($body['items'], 'Title');
    }

    private function errorCode(HTTPResponse $response): string
    {
        return $this->decode($response)['errors'][0]['code'];
    }

    private function sortedKeys(array $values): array
    {
        $keys = array_keys($values);
        sort($keys);
        return $keys;
    }

    private function sorted(array $values): array
    {
        ksort($values);
        return $values;
    }

    private function createRecords(string $class, array $rows): array
    {
        $records = [];
        foreach ($rows as $row) {
            $record = $class::create($row);
            $record->write();
            $records[] = $record;
        }
        return $records;
    }

    private function createTitled(string ...$titles): array
    {
        return $this->createRecords(ListRecord::class, array_map(fn (string $title) => ['Title' => $title], $titles));
    }

    private function createOwner(string $title, bool $changePart): ListOwnerRecord
    {
        $part = ListPart::create(['Title' => 'Part']);
        $part->write();
        $owner = ListOwnerRecord::create(['Title' => $title, 'PartID' => $part->ID]);
        $owner->write();
        $owner->publishRecursive();
        if ($changePart) {
            $part->Title = 'Part changed';
            $part->write();
        }
        return $owner;
    }

    public function testListAnswersPagedEnvelopeWithDefaults(): void
    {
        $this->createTitled('One', 'Two');
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/list-test/records', 'paged-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(['can', 'items', 'limit', 'offset', 'total'], $this->sortedKeys($body));
        $this->assertSame(20, $body['limit']);
        $this->assertSame(0, $body['offset']);
        $this->assertSame(2, $body['total']);
        $this->assertCount(2, $body['items']);
        $this->assertSame(['create' => true, 'view' => true], $this->sorted($body['can']));
        $this->assertStringContainsString('private', $response->getHeader('Cache-Control'));
        $this->assertStringNotContainsString('public', $response->getHeader('Cache-Control'));
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
    }

    public function testCanCreateFollowsCanCreateOfUser(): void
    {
        $this->createTitled('One');
        $this->actAs('editor');
        $body = $this->readList('admin/api/list-test/records');
        $this->assertSame(['create' => false, 'view' => true], $this->sorted($body['can']));
    }

    public static function provideLightItem(): array
    {
        return [
            'administrator' => [
                'role' => 'administrator',
                'expectedCan' => true,
            ],
            'editor' => [
                'role' => 'editor',
                'expectedCan' => false,
            ],
        ];
    }

    #[DataProvider('provideLightItem')]
    public function testLightItem(string $role, bool $expectedCan): void
    {
        $record = ListRecord::create([
            'Title' => 'Apple',
            'Code' => 'A1',
            'Notes' => 'n',
            'Rank' => 1,
            'IsActive' => true,
            'Password' => 'p',
            'Secret' => 's',
        ]);
        $record->write();
        $this->actAs($role);
        $body = $this->readList('admin/api/list-test/records');
        $this->assertCount(1, $body['items']);
        $item = $body['items'][0];
        $this->assertSame(['Code', 'ID', 'Rank', 'Title', 'links', 'meta'], $this->sortedKeys($item));
        $this->assertSame((int) $record->ID, $item['ID']);
        $this->assertSame('Apple', $item['Title']);
        $this->assertSame('A1', $item['Code']);
        $this->assertSame(1, $item['Rank']);
        $this->assertSame(['can', 'className', 'extensions', 'title'], $this->sortedKeys($item['meta']));
        $this->assertSame('Apple', $item['meta']['title']);
        $this->assertSame([], $item['meta']['extensions']);
        $this->assertSame(ListRecord::class, $item['meta']['className']);
        $this->assertSame(['delete' => $expectedCan, 'edit' => $expectedCan], $this->sorted($item['meta']['can']));
        $this->assertSame(
            ['self' => Director::baseURL() . 'admin/api/list-test/records/' . $record->ID],
            $item['links']
        );
    }

    public function testListFieldsReplaceSummaryFieldsAndValuesKeepTypeAsPlainText(): void
    {
        $this->createRecords(ListTypedRecord::class, [
            ['Title' => 'First', 'Code' => 'Fish & <b>chips</b>', 'Rank' => 7, 'IsActive' => true],
            ['Title' => 'Second', 'Rank' => 0, 'IsActive' => false],
        ]);
        $this->actAs('administrator');
        $items = $this->readList('admin/api/list-test/typed-records')['items'];
        $this->assertCount(2, $items);
        foreach ($items as $item) {
            $this->assertSame(['Code', 'ID', 'IsActive', 'Rank', 'links', 'meta'], $this->sortedKeys($item));
        }
        $this->assertSame('Fish & <b>chips</b>', $items[0]['Code']);
        $this->assertSame(7, $items[0]['Rank']);
        $this->assertSame(true, $items[0]['IsActive']);
        $this->assertNull($items[1]['Code']);
        $this->assertSame(0, $items[1]['Rank']);
        $this->assertSame(false, $items[1]['IsActive']);
    }

    public static function provideListAccess(): array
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
            'viewer on secured' => [
                'role' => 'viewer',
                'resource' => 'secured-records',
                'status' => 200,
                'code' => '',
            ],
            'editor on closed' => [
                'role' => 'editor',
                'resource' => 'closed-records',
                'status' => 403,
                'code' => 'forbidden',
            ],
            'administrator on closed' => [
                'role' => 'administrator',
                'resource' => 'closed-records',
                'status' => 200,
                'code' => '',
            ],
        ];
    }

    #[DataProvider('provideListAccess')]
    public function testListAccess(string $role, string $resource, int $status, string $code): void
    {
        $this->createTitled('One');
        $this->createRecords(ListSecuredRecord::class, [['Title' => 'One']]);
        $this->createRecords(ListClosedRecord::class, [['Title' => 'One']]);
        $this->actAs($role);
        $response = $this->apiGet('admin/api/list-test/' . $resource, 'paged-list');
        $this->assertStatus($status, $response);
        if ($status >= 400) {
            $this->assertSame($code, $this->errorCode($response));
        } else {
            $this->assertSame(1, $this->decode($response)['total']);
        }
    }

    public function testContextOnlyResourceHasNoListWithoutContext(): void
    {
        $this->createRecords(ListContextRecord::class, [['Title' => 'One']]);
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/list-test/context-records', 'paged-list');
        $this->assertStatus(404, $response);
        $this->assertSame('not_found', $this->errorCode($response));
    }

    public function testSingletonAddressStillAnswersItsRecord(): void
    {
        ListSingleton::current();
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/list-test/singleton', 'record');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertArrayNotHasKey('items', $body);
        $this->assertArrayHasKey('etag', $body['meta']);
    }

    public function testRecordRouteOfListedResourceIsUnchanged(): void
    {
        [$record] = $this->createTitled('Apple');
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/list-test/records/' . $record->ID, 'record');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame((int) $record->ID, $body['ID']);
        $this->assertArrayHasKey('schema', $body['links']);
        $this->assertStringContainsString('no-store', $response->getHeader('Cache-Control'));
    }

    public function testRowsTheUserCannotViewAreLeftOut(): void
    {
        $this->createTitled('Apple', 'Hidden one', 'Banana');
        $this->actAs('editor');
        $body = $this->readList('admin/api/list-test/records');
        $this->assertSame(['Apple', 'Banana'], $this->listTitles($body));
        $this->assertSame(2, $body['total']);
    }

    public function testFilterApiViewableDecidesVisibleRows(): void
    {
        $records = $this->createRecords(ListHookedRecord::class, [
            ['Title' => 'One'],
            ['Title' => 'Hidden two'],
            ['Title' => 'Three'],
        ]);
        ListHookedRecord::$calls = [];
        $this->actAs('editor');
        $memberID = Security::getCurrentUser()->ID;
        $body = $this->readList('admin/api/list-test/hooked-records');
        $this->assertSame(['One', 'Three'], $this->listTitles($body));
        $this->assertSame(2, $body['total']);
        $this->assertNotEmpty(ListHookedRecord::$calls);
        $rows = [];
        foreach (ListHookedRecord::$calls as $call) {
            $this->assertSame((string) $memberID, (string) $call['memberID']);
            foreach ($call['rows'] as $row) {
                $this->assertIsArray($row);
                $this->assertSame(['ClassName', 'ID', 'Title'], $this->sortedKeys($row));
                $this->assertSame(ListHookedRecord::class, $row['ClassName']);
                $rows[] = $row;
            }
        }
        $this->assertSame(array_map(fn ($record) => (int) $record->ID, $records), array_map(fn ($row) => (int) $row['ID'], $rows));
        $this->assertSame(['One', 'Hidden two', 'Three'], array_column($rows, 'Title'));
    }

    public function testPageIsFilledPastHiddenRows(): void
    {
        $this->createTitled('V1', 'Hidden 1', 'Hidden 2', 'V2', 'V3');
        $this->actAs('editor');
        $first = $this->readList('admin/api/list-test/records?limit=2&offset=0');
        $this->assertSame(['V1', 'V2'], $this->listTitles($first));
        $this->assertSame(3, $first['total']);
        $this->assertSame(2, $first['limit']);
        $this->assertSame(0, $first['offset']);
        $second = $this->readList('admin/api/list-test/records?limit=2&offset=2');
        $this->assertSame(['V3'], $this->listTitles($second));
        $this->assertSame(3, $second['total']);
        $this->assertSame(2, $second['offset']);
        $third = $this->readList('admin/api/list-test/records?limit=2&offset=4');
        $this->assertSame([], $this->listTitles($third));
        $this->assertSame(3, $third['total']);
        $this->assertSame(4, $third['offset']);
    }

    public function testOnlyRecordsOfServedClassesAreListed(): void
    {
        $this->createTitled('Parent row');
        $this->createRecords(ListSubRecord::class, [['Title' => 'Sub row']]);
        $this->actAs('administrator');
        $records = $this->readList('admin/api/list-test/records');
        $this->assertSame(['Parent row'], $this->listTitles($records));
        $this->assertSame(1, $records['total']);
        $subRecords = $this->readList('admin/api/list-test/sub-records');
        $this->assertSame(['Sub row'], $this->listTitles($subRecords));
        $this->assertSame(1, $subRecords['total']);
        $this->assertSame(ListSubRecord::class, $subRecords['items'][0]['meta']['className']);
    }

    public function testLimitAndOffsetPageTheList(): void
    {
        $this->createTitled('A', 'B', 'C');
        $this->actAs('administrator');
        $all = $this->readList('admin/api/list-test/records?limit=100');
        $this->assertSame(100, $all['limit']);
        $this->assertSame(['A', 'B', 'C'], $this->listTitles($all));
        $page = $this->readList('admin/api/list-test/records?limit=1&offset=1');
        $this->assertSame(1, $page['limit']);
        $this->assertSame(1, $page['offset']);
        $this->assertSame(['B'], $this->listTitles($page));
        $this->assertSame(3, $page['total']);
    }

    public static function provideInvalidPaging(): array
    {
        $queries = [
            'limit=101',
            'limit=abc',
            'limit=1.5',
            'limit=-1',
            'limit[]=5',
            'offset=-1',
            'offset=abc',
            'offset=1.5',
            'offset[]=0',
        ];
        return array_combine($queries, array_map(fn (string $query) => ['query' => $query], $queries));
    }

    #[DataProvider('provideInvalidPaging')]
    public function testInvalidPaging(string $query): void
    {
        $this->createTitled('One');
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/list-test/records?' . $query, 'paged-list');
        $this->assertStatus(400, $response);
        $this->assertCount(1, $this->decode($response)['errors']);
        $this->assertSame('invalid_paging', $this->errorCode($response));
    }

    public function testAtAnswersThePageHoldingTheVisibleRecord(): void
    {
        [$a, , $b, $c] = $this->createRecords(ListRecord::class, [
            ['Title' => 'A', 'Rank' => 1],
            ['Title' => 'Hidden', 'Rank' => 2],
            ['Title' => 'B', 'Rank' => 3],
            ['Title' => 'C', 'Rank' => 4],
        ]);
        $this->actAs('editor');
        $atC = $this->readList('admin/api/list-test/records?limit=2&at=' . $c->ID);
        $this->assertSame(2, $atC['offset']);
        $this->assertSame(2, $atC['limit']);
        $this->assertSame(['C'], $this->listTitles($atC));
        $this->assertSame(3, $atC['total']);
        $atA = $this->readList('admin/api/list-test/records?limit=2&at=' . $a->ID);
        $this->assertSame(0, $atA['offset']);
        $this->assertSame(['A', 'B'], $this->listTitles($atA));
        $sorted = $this->readList('admin/api/list-test/records?limit=2&sort=-Rank&at=' . $a->ID);
        $this->assertSame(2, $sorted['offset']);
        $this->assertSame(['A'], $this->listTitles($sorted));
    }

    public static function provideInvalidAt(): array
    {
        return [
            'with offset zero' => [
                'makeQuery' => fn (int $a, int $hidden, int $b) => "at=$a&offset=0",
            ],
            'with offset' => [
                'makeQuery' => fn (int $a, int $hidden, int $b) => "at=$a&offset=2",
            ],
            'zero' => [
                'makeQuery' => fn (int $a, int $hidden, int $b) => 'at=0',
            ],
            'negative' => [
                'makeQuery' => fn (int $a, int $hidden, int $b) => "at=-$a",
            ],
            'not a number' => [
                'makeQuery' => fn (int $a, int $hidden, int $b) => 'at=abc',
            ],
            'leading zero' => [
                'makeQuery' => fn (int $a, int $hidden, int $b) => "at=0$a",
            ],
            'array' => [
                'makeQuery' => fn (int $a, int $hidden, int $b) => "at[]=$a",
            ],
            'hidden record' => [
                'makeQuery' => fn (int $a, int $hidden, int $b) => "at=$hidden",
            ],
            'missing record' => [
                'makeQuery' => fn (int $a, int $hidden, int $b) => 'at=' . ($b + 1000),
            ],
            'filtered out record' => [
                'makeQuery' => fn (int $a, int $hidden, int $b) => "at=$b&filter[Rank:LessThan]=3",
            ],
        ];
    }

    #[DataProvider('provideInvalidAt')]
    public function testInvalidAt(callable $makeQuery): void
    {
        [$a, $hidden, $b] = $this->createRecords(ListRecord::class, [
            ['Title' => 'A', 'Rank' => 1],
            ['Title' => 'Hidden', 'Rank' => 2],
            ['Title' => 'B', 'Rank' => 3],
        ]);
        $this->actAs('editor');
        $query = $makeQuery((int) $a->ID, (int) $hidden->ID, (int) $b->ID);
        $response = $this->apiGet('admin/api/list-test/records?' . $query, 'paged-list');
        $this->assertStatus(400, $response);
        $this->assertSame('invalid_paging', $this->errorCode($response));
    }

    public function testHiddenAtLooksLikeMissingAt(): void
    {
        [, $hidden, $b] = $this->createRecords(ListRecord::class, [
            ['Title' => 'A'],
            ['Title' => 'Hidden'],
            ['Title' => 'B'],
        ]);
        $this->actAs('editor');
        $hiddenResponse = $this->apiGet('admin/api/list-test/records?at=' . $hidden->ID, 'paged-list');
        $missingResponse = $this->apiGet('admin/api/list-test/records?at=' . ($b->ID + 1000), 'paged-list');
        $this->assertStatus(400, $hiddenResponse);
        $this->assertStatus(400, $missingResponse);
        $this->assertSame((string) $missingResponse->getBody(), (string) $hiddenResponse->getBody());
    }

    public static function provideFilter(): array
    {
        return [
            'no filter name' => [
                'query' => 'filter[Title]=Banana',
                'expected' => ['Banana'],
            ],
            'ExactMatch' => [
                'query' => 'filter[Title:ExactMatch]=Banana',
                'expected' => ['Banana'],
            ],
            'ExactMatch not' => [
                'query' => 'filter[Title:ExactMatch:not]=Banana',
                'expected' => ['Apple pie', 'Cherry pie'],
            ],
            'PartialMatch' => [
                'query' => 'filter[Title:PartialMatch]=pie',
                'expected' => ['Apple pie', 'Cherry pie'],
            ],
            'PartialMatch not' => [
                'query' => 'filter[Title:PartialMatch:not]=pie',
                'expected' => ['Banana'],
            ],
            'StartsWith' => [
                'query' => 'filter[Title:StartsWith]=Ch',
                'expected' => ['Cherry pie'],
            ],
            'EndsWith' => [
                'query' => 'filter[Title:EndsWith]=na',
                'expected' => ['Banana'],
            ],
            'GreaterThan' => [
                'query' => 'filter[Rank:GreaterThan]=2',
                'expected' => ['Cherry pie'],
            ],
            'LessThan' => [
                'query' => 'filter[Rank:LessThan]=2',
                'expected' => ['Apple pie'],
            ],
            'GreaterThanOrEqual' => [
                'query' => 'filter[Rank:GreaterThanOrEqual]=2',
                'expected' => ['Banana', 'Cherry pie'],
            ],
            'LessThanOrEqual' => [
                'query' => 'filter[Rank:LessThanOrEqual]=2',
                'expected' => ['Apple pie', 'Banana'],
            ],
            'GreaterThan not' => [
                'query' => 'filter[Rank:GreaterThan:not]=2',
                'expected' => ['Apple pie', 'Banana'],
            ],
            'filters combine with AND' => [
                'query' => 'filter[Title:PartialMatch]=pie&filter[Rank:GreaterThan]=1',
                'expected' => ['Cherry pie'],
            ],
        ];
    }

    #[DataProvider('provideFilter')]
    public function testFilter(string $query, array $expected): void
    {
        $this->createRecords(ListRecord::class, [
            ['Title' => 'Apple pie', 'Rank' => 1],
            ['Title' => 'Banana', 'Rank' => 2],
            ['Title' => 'Cherry pie', 'Rank' => 3],
        ]);
        $this->actAs('administrator');
        $body = $this->readList('admin/api/list-test/records?' . $query);
        $this->assertSame($expected, $this->listTitles($body));
        $this->assertSame(count($expected), $body['total']);
    }

    public static function provideInvalidFilter(): array
    {
        $queries = [
            'filter[Nope]=x',
            'filter[Shout]=x',
            'filter[Password]=p',
            'filter[Password:ExactMatch]=p',
            'filter[Secret]=s',
            'filter[Title:Fulltext]=x',
            'filter[Title:ExactMatch:nocase]=x',
            'filter[Title:ExactMatch:not:not]=x',
            'filter[Title][]=x',
            'filter=Apple',
            'filter[Sub.Title]=x',
        ];
        return array_combine($queries, array_map(fn (string $query) => ['query' => $query], $queries));
    }

    #[DataProvider('provideInvalidFilter')]
    public function testInvalidFilter(string $query): void
    {
        $this->createRecords(ListRecord::class, [['Title' => 'Apple', 'Password' => 'p', 'Secret' => 's']]);
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/list-test/records?' . $query, 'paged-list');
        $this->assertStatus(400, $response);
        $this->assertSame('invalid_filter', $this->errorCode($response));
    }

    public static function provideSort(): array
    {
        return [
            'no sort' => [
                'query' => '',
                'expected' => ['B', 'C', 'A'],
            ],
            'ascending' => [
                'query' => 'sort=Title',
                'expected' => ['A', 'B', 'C'],
            ],
            'descending' => [
                'query' => 'sort=-Title',
                'expected' => ['C', 'B', 'A'],
            ],
            'descending then ascending' => [
                'query' => 'sort=-Rank,Title',
                'expected' => ['A', 'B', 'C'],
            ],
            'ascending then descending' => [
                'query' => 'sort=Rank,-Title',
                'expected' => ['C', 'B', 'A'],
            ],
        ];
    }

    #[DataProvider('provideSort')]
    public function testSort(string $query, array $expected): void
    {
        $this->createRecords(ListRecord::class, [
            ['Title' => 'B', 'Rank' => 2],
            ['Title' => 'C', 'Rank' => 1],
            ['Title' => 'A', 'Rank' => 2],
        ]);
        $this->actAs('administrator');
        $body = $this->readList('admin/api/list-test/records?' . $query);
        $this->assertSame($expected, $this->listTitles($body));
    }

    public function testTiesAreBrokenByAscendingId(): void
    {
        $this->createRecords(ListRecord::class, [
            ['Title' => 'X1', 'Rank' => 5],
            ['Title' => 'X2', 'Rank' => 5],
            ['Title' => 'X3', 'Rank' => 5],
            ['Title' => 'Y', 'Rank' => 9],
        ]);
        $this->actAs('administrator');
        foreach (['X1', 'X2', 'X3'] as $offset => $title) {
            $body = $this->readList("admin/api/list-test/records?sort=Rank&limit=1&offset=$offset");
            $this->assertSame([$title], $this->listTitles($body));
        }
        $descending = $this->readList('admin/api/list-test/records?sort=-Rank');
        $this->assertSame(['Y', 'X1', 'X2', 'X3'], $this->listTitles($descending));
    }

    public static function provideInvalidSort(): array
    {
        $queries = [
            'sort=Nope',
            'sort=Shout',
            'sort=Password',
            'sort=-Password',
            'sort=Secret',
            'sort=Title,Nope',
            'sort=Title,',
            'sort[]=Title',
        ];
        return array_combine($queries, array_map(fn (string $query) => ['query' => $query], $queries));
    }

    #[DataProvider('provideInvalidSort')]
    public function testInvalidSort(string $query): void
    {
        $this->createTitled('One');
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/list-test/records?' . $query, 'paged-list');
        $this->assertStatus(400, $response);
        $this->assertSame('invalid_sort', $this->errorCode($response));
    }

    public static function provideSearch(): array
    {
        return [
            'title or code' => [
                'query' => 'q=pie',
                'expected' => ['Apple pie', 'Banana'],
            ],
            'field outside the list keys' => [
                'query' => 'q=zebra',
                'expected' => [],
            ],
            'field that is not a string' => [
                'query' => 'q=7',
                'expected' => [],
            ],
            'combined with a filter' => [
                'query' => 'q=pie&filter[Rank:GreaterThan]=5',
                'expected' => ['Apple pie'],
            ],
        ];
    }

    #[DataProvider('provideSearch')]
    public function testSearch(string $query, array $expected): void
    {
        $this->createRecords(ListRecord::class, [
            ['Title' => 'Apple pie', 'Code' => 'K1', 'Notes' => 'zebra', 'Rank' => 7],
            ['Title' => 'Banana', 'Code' => 'pie-9', 'Notes' => 'none', 'Rank' => 2],
            ['Title' => 'Cherry', 'Code' => 'K3', 'Notes' => 'none', 'Rank' => 3],
        ]);
        $this->actAs('administrator');
        $body = $this->readList('admin/api/list-test/records?' . $query);
        $this->assertSame($expected, $this->listTitles($body));
        $this->assertSame(count($expected), $body['total']);
    }

    public static function provideInvalidSearch(): array
    {
        return [
            'class with no string list key' => [
                'url' => 'admin/api/list-test/numbers?q=One',
            ],
            'q is not a string' => [
                'url' => 'admin/api/list-test/records?q[]=x',
            ],
        ];
    }

    #[DataProvider('provideInvalidSearch')]
    public function testInvalidSearch(string $url): void
    {
        $this->createRecords(ListNumberRecord::class, [['Title' => 'One', 'Rank' => 1]]);
        $this->createTitled('One');
        $this->actAs('administrator');
        $response = $this->apiGet($url, 'paged-list');
        $this->assertStatus(400, $response);
        $this->assertSame('invalid_filter', $this->errorCode($response));
    }

    public function testStageOfListAndRowStatus(): void
    {
        [$published] = $this->createRecords(ListVersionedRecord::class, [
            ['Title' => 'Published'],
            ['Title' => 'Draft only'],
        ]);
        $published->publishSingle();
        $this->actAs('administrator');
        $draft = $this->readList('admin/api/list-test/versioned-records');
        $this->assertSame(['Published', 'Draft only'], $this->listTitles($draft));
        $this->assertSame(['published', 'draft'], array_column(array_column($draft['items'], 'meta'), 'status'));
        $this->assertSame([true, true], array_map(fn (array $item) => $item['meta']['can']['edit'], $draft['items']));
        $live = $this->readList('admin/api/list-test/versioned-records?stage=Live');
        $this->assertSame(['Published'], $this->listTitles($live));
        $this->assertSame(1, $live['total']);
        $this->assertFalse($live['items'][0]['meta']['can']['edit']);
        $response = $this->apiGet('admin/api/list-test/versioned-records?stage=nope', 'paged-list');
        $this->assertStatus(400, $response);
        $this->assertSame('invalid_stage', $this->errorCode($response));
    }

    public function testListRowsCarryOwnedChangesUnlessConfigLeavesItOut(): void
    {
        Config::modify()->set(RecordRepresenter::class, 'owned_changes', true);
        $this->createOwner('Clean', false);
        $changed = $this->createOwner('Changed', true);
        $this->actAs('administrator');
        $rows = $this->readList('admin/api/list-test/owner-records')['items'];
        $this->assertSame(['Clean', 'Changed'], array_column($rows, 'Title'));
        $this->assertSame(false, $rows[0]['meta']['ownedChanges']);
        $this->assertSame(true, $rows[1]['meta']['ownedChanges']);
        foreach ($rows as $row) {
            $response = $this->apiGet('admin/api/list-test/owner-records/' . $row['ID'], 'record');
            $this->assertStatus(200, $response);
            $this->assertSame($this->decode($response)['meta']['ownedChanges'], $row['meta']['ownedChanges']);
        }
        Config::modify()->set(RecordRepresenter::class, 'owned_changes', false);
        $rows = $this->readList('admin/api/list-test/owner-records')['items'];
        $this->assertCount(2, $rows);
        foreach ($rows as $row) {
            $this->assertArrayNotHasKey('ownedChanges', $row['meta']);
        }
        $response = $this->apiGet('admin/api/list-test/owner-records/' . $changed->ID, 'record');
        $this->assertStatus(200, $response);
        $this->assertSame(true, $this->decode($response)['meta']['ownedChanges']);
    }

    private function createMembers(string $domain, array $rows): array
    {
        $members = $this->createRecords(
            Member::class,
            array_map(fn (array $row) => array_merge($row, ['Email' => $row['Email'] . '@' . $domain]), $rows)
        );
        Config::modify()->merge(ResourceRegistry::class, 'served_classes', [['class' => Member::class]]);
        return $members;
    }

    private function createOrderedMembers(): array
    {
        return $this->createMembers('order.example.com', [
            ['FirstName' => 'Jig', 'Surname' => 'Viewer', 'Email' => 'viewer'],
            ['FirstName' => 'Jig', 'Surname' => 'Editor', 'Email' => 'editor'],
            ['FirstName' => 'Ann', 'Surname' => 'Editor', 'Email' => 'ann'],
            ['FirstName' => 'Jig', 'Surname' => 'Viewer', 'Email' => 'viewer2'],
        ]);
    }

    public function testListWithNoSortIsInDefaultSortThenIdOrder(): void
    {
        [$m1, $m2, $m3, $m4] = $this->createOrderedMembers();
        $this->actAs('administrator');
        $url = 'admin/api/framework/members?filter[Email:EndsWith]=@order.example.com';
        $body = $this->readList($url);
        $this->assertSame([$m3->ID, $m2->ID, $m1->ID, $m4->ID], array_column($body['items'], 'ID'));
        $this->assertSame(4, $body['total']);
        $paged = $this->readList($url . '&limit=2&offset=2');
        $this->assertSame([$m1->ID, $m4->ID], array_column($paged['items'], 'ID'));
    }

    public function testExplicitSortReplacesDefaultSort(): void
    {
        [$m1, $m2, $m3, $m4] = $this->createOrderedMembers();
        $this->actAs('administrator');
        $body = $this->readList('admin/api/framework/members?filter[Email:EndsWith]=@order.example.com&sort=-Email');
        $this->assertSame([$m4->ID, $m1->ID, $m2->ID, $m3->ID], array_column($body['items'], 'ID'));
    }

    public function testListRowMetaTitleIsTheGetTitleOfTheRecord(): void
    {
        [$a, $b, $c] = $this->createMembers('title.example.com', [
            ['FirstName' => 'Jig', 'Surname' => 'Editor', 'Email' => 'editor'],
            ['FirstName' => 'Jig', 'Surname' => 'Viewer', 'Email' => 'viewer'],
            ['Email' => 'blank'],
        ]);
        $this->actAs('administrator');
        $items = $this->readList('admin/api/framework/members?filter[Email:EndsWith]=@title.example.com')['items'];
        foreach ($items as $item) {
            $this->assertArrayHasKey('title', $item['meta']);
            $this->assertIsString($item['meta']['title']);
        }
        $titles = array_map(fn (array $meta) => $meta['title'], array_column($items, 'meta', 'ID'));
        $expected = [$a->ID => 'Editor, Jig', $b->ID => 'Viewer, Jig', $c->ID => ''];
        ksort($expected);
        ksort($titles);
        $this->assertSame($expected, $titles);
        $this->assertSame('Jig', array_column($items, 'FirstName', 'ID')[$a->ID]);
        $this->assertSame('Jig', array_column($items, 'FirstName', 'ID')[$b->ID]);
    }
}
