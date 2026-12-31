<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\ListFiltersTest\FilterFirstItem;
use SilverStripe\Admin\Tests\Api\ListFiltersTest\FilterFirstSubItem;
use SilverStripe\Admin\Tests\Api\ListFiltersTest\FilterHolder;
use SilverStripe\Admin\Tests\Api\ListFiltersTest\FilterItem;
use SilverStripe\Admin\Tests\Api\ListFiltersTest\TitleStartFilter;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Member;
use SilverStripe\Security\SecurityToken;

class ListFiltersTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        FilterItem::class,
        FilterFirstItem::class,
        FilterFirstSubItem::class,
        FilterHolder::class,
    ];

    private const BASE = 'admin/api/filter-test/';

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        $this->serve(['first_class' => FilterFirstItem::class]);
        TitleStartFilter::$calls = [];
    }

    private function serve(array $itemConfig): void
    {
        $module = 'filter-test';
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            $itemConfig + [
                'class' => FilterItem::class,
                'module' => $module,
                'name' => 'items',
                'hierarchy' => true,
                'group' => 'ParentID',
                'sort' => 'Sort',
                'list_fields' => ['Title'],
                'filters' => ['Starts' => TitleStartFilter::class],
            ],
            ['class' => FilterHolder::class, 'module' => $module, 'name' => 'holders'],
        ]);
    }

    private function createItem(string $title, array $extra = [], string $class = FilterItem::class): FilterItem
    {
        $item = $class::create(['Title' => $title] + $extra);
        $item->write();
        return $item;
    }

    /**
     * @return array{FilterHolder, FilterItem} The holder and the parent P of the items A, B, C and D
     */
    private function createStandardRows(): array
    {
        $holder = FilterHolder::create(['Title' => 'Holder']);
        $holder->write();
        $parent = $this->createItem('P');
        $rows = [
            'A' => FilterItem::class,
            'B' => FilterFirstItem::class,
            'C' => FilterItem::class,
            'D' => FilterFirstSubItem::class,
        ];
        $sort = 0;
        foreach ($rows as $title => $class) {
            $extra = ['ParentID' => $parent->ID, 'HolderID' => $holder->ID, 'Sort' => ++$sort];
            $this->createItem($title, $extra, $class);
        }
        return [$holder, $parent];
    }

    private function send(string $method, string $url, array|null $body = null, string $schema = 'paged-list'): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, $url, $schema, $body, ['X-SecurityID' => 'jig-token']);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function readList(string $path, string $schema = 'paged-list'): array
    {
        $response = $this->send('GET', ListFiltersTest::BASE . $path, null, $schema);
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    private function assertTitles(array $expected, string $path, string $schema = 'paged-list'): void
    {
        $body = $this->readList($path, $schema);
        $this->assertSame($expected, array_column($body['items'], 'Title'));
        $this->assertSame(count($expected), $body['total']);
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response): void
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
    }

    /**
     * @return array{string, string} The path and the schema of the list
     */
    private function otherList(string $kind, FilterHolder $holder, FilterItem $parent): array
    {
        return match ($kind) {
            'relation' => ["holders/{$holder->ID}/items?", 'paged-list'],
            'children' => ["items/{$parent->ID}/children?", 'paged-list'],
            'picker' => [
                "items?context[record]=filter-test/holders/{$holder->ID}&context[relation]=Chosen"
                    . "&filter[ParentID]={$parent->ID}",
                'candidate-list',
            ],
        };
    }

    private function assertLoadFails(string $name): void
    {
        try {
            ResourceRegistry::singleton()->getServedClasses();
        } catch (LogicException $e) {
            $this->assertStringContainsString(FilterItem::class, $e->getMessage());
            $this->assertStringContainsString($name, $e->getMessage());
            return;
        }
        $this->fail('Expected a LogicException');
    }

    public function testFilterOfTheEntryNarrowsTheListBesideTheOtherKeys(): void
    {
        $this->serve([]);
        $this->createItem('pie one');
        $this->createItem('pie two');
        $third = $this->createItem('pie three');
        $this->createItem('Hidden pie');
        $this->createItem('cake');
        $this->actAs('administrator');
        $memberID = Member::get()->find('Email', 'jig-admin@example.com')->ID;
        $query = 'items?filter[Starts]=pie&sort=-Title';
        $this->assertTitles(['pie two', 'pie three', 'pie one'], $query);
        $this->assertSame(['value' => 'pie', 'memberID' => $memberID], TitleStartFilter::$calls[0]);
        $this->assertTitles(['pie three', 'pie one'], $query . '&filter[Title:EndsWith]=e&q=pie');
        $body = $this->readList($query . '&limit=1&at=' . $third->ID);
        $this->assertSame(1, $body['offset']);
        $this->assertSame(3, $body['total']);
        $this->assertSame(['pie three'], array_column($body['items'], 'Title'));
        $this->assertTitles([], 'items?filter[Starts]=Hidden');
    }

    public static function provideWrongFilterStopsTheRegistry(): array
    {
        return [
            'name of a database field' => ['filters' => ['Title' => TitleStartFilter::class]],
            'name of the ID' => ['filters' => ['ID' => TitleStartFilter::class]],
            'name of a relation column' => ['filters' => ['ParentID' => TitleStartFilter::class]],
            'class that is no filter' => ['filters' => ['Starts' => FilterHolder::class]],
            'class that does not exist' => ['filters' => ['Starts' => 'App\NoSuchFilter']],
        ];
    }

    #[DataProvider('provideWrongFilterStopsTheRegistry')]
    public function testWrongFilterStopsTheRegistry(array $filters): void
    {
        $this->serve(['filters' => $filters]);
        $this->assertLoadFails((string) array_key_first($filters));
    }

    public static function provideFirstClassOutsideTheEntryStopsTheRegistry(): array
    {
        return [
            'class of another entry' => ['firstClass' => FilterHolder::class],
            'class that does not exist' => ['firstClass' => 'App\NoSuchClass'],
        ];
    }

    #[DataProvider('provideFirstClassOutsideTheEntryStopsTheRegistry')]
    public function testFirstClassOutsideTheEntryStopsTheRegistry(string $firstClass): void
    {
        $this->serve(['first_class' => $firstClass]);
        $this->assertLoadFails($firstClass);
    }

    public static function provideUnknownFilterIsRefused(): array
    {
        return [
            'unknown name' => ['filter' => 'filter[Nope]=A'],
            'name in another letter case' => ['filter' => 'filter[starts]=A'],
            'with a search filter' => ['filter' => 'filter[Starts:ExactMatch]=A'],
            'with a search filter and not' => ['filter' => 'filter[Starts:ExactMatch:not]=A'],
            'with not' => ['filter' => 'filter[Starts:not]=A'],
            'list of values' => ['filter' => 'filter[Starts][]=A'],
            'value that the filter refuses' => ['filter' => 'filter[Starts]=bad'],
        ];
    }

    #[DataProvider('provideUnknownFilterIsRefused')]
    public function testUnknownFilterIsRefused(string $filter): void
    {
        [, $parent] = $this->createStandardRows();
        $this->actAs('administrator');
        $url = ListFiltersTest::BASE . "items?filter[ParentID]={$parent->ID}&$filter";
        $this->assertSingleError(400, 'invalid_filter', $this->send('GET', $url));
    }

    public static function provideFirstClassLeadsTheListWithEachSort(): array
    {
        return [
            'no sort' => [
                'sort' => '',
                'expected' => ['B', 'D', 'A', 'C'],
            ],
            'title' => [
                'sort' => '&sort=Title',
                'expected' => ['B', 'D', 'A', 'C'],
            ],
            'title descending' => [
                'sort' => '&sort=-Title',
                'expected' => ['D', 'B', 'C', 'A'],
            ],
            'sort column descending' => [
                'sort' => '&sort=-Sort',
                'expected' => ['D', 'B', 'C', 'A'],
            ],
        ];
    }

    #[DataProvider('provideFirstClassLeadsTheListWithEachSort')]
    public function testFirstClassLeadsTheListWithEachSort(string $sort, array $expected): void
    {
        [, $parent] = $this->createStandardRows();
        $this->actAs('administrator');
        $this->assertTitles($expected, "items?filter[ParentID]={$parent->ID}$sort");
    }

    public static function provideOtherListsKeepTheirOrder(): array
    {
        return [
            'relation list' => ['kind' => 'relation'],
            'picker list' => ['kind' => 'picker'],
            'children list' => ['kind' => 'children'],
        ];
    }

    #[DataProvider('provideOtherListsKeepTheirOrder')]
    public function testOtherListsKeepTheirOrder(string $kind): void
    {
        [$holder, $parent] = $this->createStandardRows();
        [$path, $schema] = $this->otherList($kind, $holder, $parent);
        $this->actAs('administrator');
        $this->assertTitles(['A', 'B', 'C', 'D'], $path, $schema);
        $this->assertTitles(['D', 'C', 'B', 'A'], $path . '&sort=-Title', $schema);
    }

    public static function provideFilterOfTheEntryWorksInOtherLists(): array
    {
        return [
            'relation list' => ['kind' => 'relation'],
            'picker list' => ['kind' => 'picker'],
            'children list' => ['kind' => 'children'],
        ];
    }

    #[DataProvider('provideFilterOfTheEntryWorksInOtherLists')]
    public function testFilterOfTheEntryWorksInOtherLists(string $kind): void
    {
        [$holder, $parent] = $this->createStandardRows();
        [$path, $schema] = $this->otherList($kind, $holder, $parent);
        $this->actAs('administrator');
        $this->assertTitles(['C'], $path . '&filter[Starts]=C', $schema);
    }

    private function exportTitles(array $body): array
    {
        $response = $this->send('POST', ListFiltersTest::BASE . 'items:export', $body, 'error');
        $this->assertStatus(200, $response);
        $text = substr((string) $response->getBody(), 3);
        $lines = explode("\r\n", $text);
        array_pop($lines);
        $rows = array_map(fn (string $line) => str_getcsv($line, ',', '"', ''), $lines);
        return array_column(array_slice($rows, 1), 0);
    }

    public function testExportHasTheFilterAndTheOrderOfTheList(): void
    {
        [, $parent] = $this->createStandardRows();
        $this->actAs('administrator');
        $sorted = $this->exportTitles(['filter' => ['ParentID' => $parent->ID], 'sort' => '-Title']);
        $this->assertSame(['D', 'B', 'C', 'A'], $sorted);
        $this->assertSame(['C'], $this->exportTitles(['filter' => ['Starts' => 'C']]));
    }
}
