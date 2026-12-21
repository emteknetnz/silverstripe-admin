<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\HierarchyTest\HierarchyBranch;
use SilverStripe\Admin\Tests\Api\HierarchyTest\HierarchyExcludedNode;
use SilverStripe\Admin\Tests\Api\HierarchyTest\HierarchyHiddenNode;
use SilverStripe\Admin\Tests\Api\HierarchyTest\HierarchyLeaf;
use SilverStripe\Admin\Tests\Api\HierarchyTest\HierarchyNode;
use SilverStripe\Admin\Tests\Api\HierarchyTest\HierarchyPlain;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\SecurityToken;

class HierarchyTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        HierarchyNode::class,
        HierarchyLeaf::class,
        HierarchyBranch::class,
        HierarchyHiddenNode::class,
        HierarchyExcludedNode::class,
        HierarchyPlain::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $this->servedClasses());
    }

    private function servedClasses(): array
    {
        $module = 'hierarchy-test';
        return [
            [
                'class' => HierarchyNode::class,
                'module' => $module,
                'name' => 'nodes',
                'hierarchy' => true,
                'group' => 'ParentID',
                'sort' => 'Sort',
                'list_fields' => ['Title', 'ParentID', 'Sort'],
                'exclude' => [HierarchyExcludedNode::class],
            ],
            ['class' => HierarchyPlain::class, 'module' => $module, 'name' => 'plains'],
        ];
    }

    private function send(
        string $method,
        string $url,
        array|object|string|null $body = null,
        string $schema = 'record'
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, 'admin/api/hierarchy-test/' . $url, $schema, $body, ['X-SecurityID' => 'jig-token']);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response, ?string $field = null): void
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        if ($field === null) {
            $this->assertArrayNotHasKey('field', $errors[0]);
        } else {
            $this->assertSame($field, $errors[0]['field']);
        }
    }

    private function createNode(string $title, int $sort = 1, ?HierarchyNode $parent = null, string $class = HierarchyNode::class): HierarchyNode
    {
        $node = $class::create(['Title' => $title, 'Sort' => $sort, 'ParentID' => $parent?->ID ?? 0]);
        $node->write();
        return $node;
    }

    private function idOf(HierarchyNode $node): int
    {
        return intval($node->ID);
    }

    private function ref(HierarchyNode $node): array
    {
        return ['ID' => $this->idOf($node), 'Title' => $node->Title];
    }

    private function typeItem(string $class): array
    {
        $item = ['className' => $class, 'title' => (string) $class::singleton()->i18n_singular_name()];
        if ($class === HierarchyLeaf::class) {
            $item['description'] = 'A leaf node';
        }
        return $item;
    }

    private function typeItems(array $classes): array
    {
        $items = array_map($this->typeItem(...), $classes);
        usort($items, fn (array $a, array $b) => strcmp($a['className'], $b['className']));
        return $items;
    }

    private function sortedItems(HTTPResponse $response): array
    {
        $items = $this->decode($response)['items'];
        usort($items, fn (array $a, array $b) => strcmp($a['className'], $b['className']));
        return $items;
    }

    private function idsOf(HTTPResponse $response): array
    {
        return array_map(intval(...), array_column($this->decode($response)['items'], 'ID'));
    }

    private function nodeCount(): int
    {
        return HierarchyNode::get()->count();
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

    public function testServedClassReadsTheHierarchyKeys(): void
    {
        $nodes = ResourceRegistry::singleton()->findByAddress('hierarchy-test', 'nodes');
        $plains = ResourceRegistry::singleton()->findByAddress('hierarchy-test', 'plains');
        $this->assertTrue($nodes->isHierarchy());
        $this->assertSame('ParentID', $nodes->getGroupField());
        $this->assertFalse($plains->isHierarchy());
        $this->assertNull($plains->getGroupField());
    }

    public static function provideAResourceThatIsNotAHierarchyHasNoHierarchyRoutes(): array
    {
        return [
            'root types' => [
                'method' => 'GET',
                'path' => 'plains/types',
                'body' => null,
            ],
            'record types' => [
                'method' => 'GET',
                'path' => 'plains/{id}/types',
                'body' => null,
            ],
            'children list' => [
                'method' => 'GET',
                'path' => 'plains/{id}/children',
                'body' => null,
            ],
            'children create' => [
                'method' => 'POST',
                'path' => 'plains/{id}/children',
                'body' => ['Title' => 'New'],
            ],
        ];
    }

    #[DataProvider('provideAResourceThatIsNotAHierarchyHasNoHierarchyRoutes')]
    public function testAResourceThatIsNotAHierarchyHasNoHierarchyRoutes(string $method, string $path, ?array $body): void
    {
        $plain = HierarchyPlain::create(['Title' => 'X']);
        $plain->write();
        $this->actAs('administrator');
        $response = $this->send($method, str_replace('{id}', (string) $plain->ID, $path), $body);
        $this->assertSingleError(404, 'not_found', $response);
        $this->assertSame(1, HierarchyPlain::get()->count());
    }

    public function testRootTypesListTheCreatableClassesThatMayBeAtTheRoot(): void
    {
        $this->actAs('administrator');
        $response = $this->send('GET', 'nodes/types', null, 'type-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(2, $body['total']);
        $this->assertSame($this->typeItems([HierarchyLeaf::class, HierarchyNode::class]), $this->sortedItems($response));
        foreach (['limit', 'offset', 'can'] as $key) {
            $this->assertArrayNotHasKey($key, $body);
        }
        $this->assertStringContainsString('private', (string) $response->getHeader('Cache-Control'));
    }

    public function testRootTypesAreEmptyWhenCanCreateRefusesAndListedForAnEditor(): void
    {
        $this->actAs('no-permissions');
        $response = $this->send('GET', 'nodes/types', null, 'type-list');
        $this->assertStatus(200, $response);
        $this->assertSame(['items' => [], 'total' => 0], $this->decode($response));
        $this->actAs('editor');
        $response = $this->send('GET', 'nodes/types', null, 'type-list');
        $this->assertStatus(200, $response);
        $this->assertSame(2, $this->decode($response)['total']);
        $this->assertSame($this->typeItems([HierarchyLeaf::class, HierarchyNode::class]), $this->sortedItems($response));
    }

    public static function provideTypesBelowARecordFollowAllowedChildrenOfTheParent(): array
    {
        return [
            'plain node' => [
                'parent' => 'P',
                'expected' => [HierarchyBranch::class, HierarchyLeaf::class, HierarchyNode::class],
            ],
            'branch' => [
                'parent' => 'B',
                'expected' => [HierarchyLeaf::class],
            ],
            'leaf' => [
                'parent' => 'L',
                'expected' => [],
            ],
        ];
    }

    #[DataProvider('provideTypesBelowARecordFollowAllowedChildrenOfTheParent')]
    public function testTypesBelowARecordFollowAllowedChildrenOfTheParent(string $parent, array $expected): void
    {
        $nodes = ['P' => $this->createNode('P')];
        $nodes['B'] = $this->createNode('B', 1, $nodes['P'], HierarchyBranch::class);
        $nodes['L'] = $this->createNode('L', 1, null, HierarchyLeaf::class);
        $this->actAs('administrator');
        $response = $this->send('GET', "nodes/{$nodes[$parent]->ID}/types", null, 'type-list');
        $this->assertStatus(200, $response);
        $this->assertSame(count($expected), $this->decode($response)['total']);
        $this->assertSame($this->typeItems($expected), $this->sortedItems($response));
        if (!$expected) {
            $this->assertSame(['items' => [], 'total' => 0], $this->decode($response));
        }
    }

    public function testCanCreateOfTheClassGetsTheParentInTheParentContextKey(): void
    {
        $closed = $this->createNode('Closed');
        $open = $this->createNode('Open');
        $this->actAs('administrator');
        $response = $this->send('GET', "nodes/{$closed->ID}/types", null, 'type-list');
        $this->assertStatus(200, $response);
        $this->assertSame(['items' => [], 'total' => 0], $this->decode($response));
        $response = $this->send('GET', "nodes/{$open->ID}/types", null, 'type-list');
        $this->assertStatus(200, $response);
        $this->assertSame(3, $this->decode($response)['total']);
    }

    public function testAUserWhoMayNotAddChildrenToTheParentGetsAnEmptyTypeList(): void
    {
        $parent = $this->createNode('P');
        $this->actAs('editor');
        $response = $this->send('GET', "nodes/{$parent->ID}/types", null, 'type-list');
        $this->assertStatus(200, $response);
        $this->assertSame(['items' => [], 'total' => 0], $this->decode($response));
    }

    public function testTypesBelowARecordTheUserCannotViewAreNotFound(): void
    {
        $hidden = $this->createNode('Hidden');
        $this->actAs('administrator');
        $this->assertSingleError(404, 'not_found', $this->send('GET', "nodes/{$hidden->ID}/types", null, 'type-list'));
        $this->assertSingleError(404, 'not_found', $this->send('GET', 'nodes/999999/types', null, 'type-list'));
    }

    public function testACreateAtTheRootAnswersTheNewRootRecord(): void
    {
        $this->actAs('administrator');
        $response = $this->send('POST', 'nodes', ['ClassName' => HierarchyNode::class, 'Title' => 'Root']);
        $this->assertStatus(201, $response);
        $body = $this->decode($response);
        $this->assertSame(HierarchyNode::class, $body['meta']['className']);
        $this->assertSame('Root', $body['Title']);
        $this->assertSame(0, $body['ParentID']);
        $this->assertFalse($body['meta']['hasChildren']);
        $this->assertSame([], $body['meta']['ancestors']);
        $this->assertStringEndsWith("admin/api/hierarchy-test/nodes/{$body['ID']}", (string) $response->getHeader('Location'));
        $stored = HierarchyNode::get();
        $this->assertCount(1, $stored);
        $this->assertSame('0', (string) $stored->first()->ParentID);
    }

    public static function provideClassRulesOfACreateAtTheRoot(): array
    {
        return [
            'missing' => [
                'body' => ['Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_served',
            ],
            'excluded' => [
                'body' => ['ClassName' => HierarchyExcludedNode::class, 'Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_served',
            ],
            'other entry' => [
                'body' => ['ClassName' => HierarchyPlain::class, 'Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_served',
            ],
            'hidden' => [
                'body' => ['ClassName' => HierarchyHiddenNode::class, 'Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_allowed',
            ],
            'not at the root' => [
                'body' => ['ClassName' => HierarchyBranch::class, 'Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_allowed',
            ],
            'leaf' => [
                'body' => ['ClassName' => HierarchyLeaf::class, 'Title' => 'X'],
                'status' => 201,
                'code' => '',
            ],
        ];
    }

    #[DataProvider('provideClassRulesOfACreateAtTheRoot')]
    public function testClassRulesOfACreateAtTheRoot(array $body, int $status, string $code): void
    {
        $this->actAs('administrator');
        $response = $this->send('POST', 'nodes', $body);
        if ($status === 201) {
            $this->assertStatus(201, $response);
            $this->assertSame(HierarchyLeaf::class, $this->decode($response)['meta']['className']);
            $stored = HierarchyNode::get()->first();
            $this->assertSame(HierarchyLeaf::class, $stored->ClassName);
            $this->assertSame('0', (string) $stored->ParentID);
        } else {
            $this->assertSingleError($status, $code, $response, 'ClassName');
            $this->assertSame(0, $this->nodeCount());
        }
    }

    public function testAUserWhoMayNotCreateAtTheRootGetsForbidden(): void
    {
        $this->actAs('no-permissions');
        $response = $this->send('POST', 'nodes', ['ClassName' => HierarchyNode::class, 'Title' => 'X']);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertSame(0, $this->nodeCount());
    }

    public function testTheGroupFieldInARootCreateBodyIsNotWritable(): void
    {
        $parent = $this->createNode('P');
        $this->actAs('administrator');
        $response = $this->send('POST', 'nodes', ['ClassName' => HierarchyNode::class, 'Title' => 'X', 'ParentID' => $parent->ID]);
        $this->assertSingleError(422, 'field_not_writable', $response, 'ParentID');
        $this->assertSame(1, $this->nodeCount());
    }

    public function testACreateBelowARecordAnswersTheChildWithTheParentFromTheUrl(): void
    {
        $root = $this->createNode('R');
        $parent = $this->createNode('P', 1, $root);
        $this->actAs('administrator');
        $response = $this->send('POST', "nodes/{$parent->ID}/children", ['ClassName' => HierarchyLeaf::class, 'Title' => 'C']);
        $this->assertStatus(201, $response);
        $body = $this->decode($response);
        $this->assertSame(HierarchyLeaf::class, $body['meta']['className']);
        $this->assertSame('C', $body['Title']);
        $this->assertSame($this->idOf($parent), $body['ParentID']);
        $this->assertFalse($body['meta']['hasChildren']);
        $this->assertSame([$this->ref($root), $this->ref($parent)], $body['meta']['ancestors']);
        $this->assertStringEndsWith("admin/api/hierarchy-test/nodes/{$body['ID']}", (string) $response->getHeader('Location'));
        $stored = HierarchyNode::get()->byID($body['ID']);
        $this->assertSame(HierarchyLeaf::class, $stored->ClassName);
        $this->assertSame((string) $parent->ID, (string) $stored->ParentID);
    }

    public static function provideClassRulesOfACreateBelowARecord(): array
    {
        return [
            'missing' => [
                'parent' => 'P',
                'body' => ['Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_served',
            ],
            'excluded' => [
                'parent' => 'P',
                'body' => ['ClassName' => HierarchyExcludedNode::class, 'Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_served',
            ],
            'hidden' => [
                'parent' => 'P',
                'body' => ['ClassName' => HierarchyHiddenNode::class, 'Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_allowed',
            ],
            'not allowed by the parent' => [
                'parent' => 'B',
                'body' => ['ClassName' => HierarchyNode::class, 'Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_allowed',
            ],
            'branch below a record' => [
                'parent' => 'P',
                'body' => ['ClassName' => HierarchyBranch::class, 'Title' => 'X'],
                'status' => 201,
                'code' => '',
            ],
        ];
    }

    #[DataProvider('provideClassRulesOfACreateBelowARecord')]
    public function testClassRulesOfACreateBelowARecord(string $parent, array $body, int $status, string $code): void
    {
        $nodes = ['P' => $this->createNode('P')];
        $nodes['B'] = $this->createNode('B', 1, $nodes['P'], HierarchyBranch::class);
        $before = $this->nodeCount();
        $this->actAs('administrator');
        $response = $this->send('POST', "nodes/{$nodes[$parent]->ID}/children", $body);
        if ($status === 201) {
            $this->assertStatus(201, $response);
            $this->assertSame(HierarchyBranch::class, $this->decode($response)['meta']['className']);
            $stored = HierarchyNode::get()->byID($this->decode($response)['ID']);
            $this->assertSame((string) $nodes[$parent]->ID, (string) $stored->ParentID);
        } else {
            $this->assertSingleError($status, $code, $response, 'ClassName');
            $this->assertSame($before, $this->nodeCount());
        }
    }

    public function testTheGroupFieldInAChildCreateBodyIsNotWritable(): void
    {
        $parent = $this->createNode('P');
        $other = $this->createNode('Q');
        $this->actAs('administrator');
        $response = $this->send('POST', "nodes/{$parent->ID}/children", ['ClassName' => HierarchyNode::class, 'Title' => 'X', 'ParentID' => $other->ID]);
        $this->assertSingleError(422, 'field_not_writable', $response, 'ParentID');
        $this->assertSame(2, $this->nodeCount());
    }

    public static function provideWhoMayCreateBelowARecord(): array
    {
        return [
            'cannot add children' => [
                'role' => 'editor',
                'parent' => 'P',
                'status' => 403,
                'code' => 'forbidden',
            ],
            'canCreate refuses the parent' => [
                'role' => 'administrator',
                'parent' => 'Closed',
                'status' => 403,
                'code' => 'forbidden',
            ],
            'parent not viewable' => [
                'role' => 'administrator',
                'parent' => 'Hidden',
                'status' => 404,
                'code' => 'not_found',
            ],
        ];
    }

    #[DataProvider('provideWhoMayCreateBelowARecord')]
    public function testWhoMayCreateBelowARecord(string $role, string $parent, int $status, string $code): void
    {
        $nodes = [];
        foreach (['P', 'Closed', 'Hidden'] as $title) {
            $nodes[$title] = $this->createNode($title);
        }
        $this->actAs($role);
        $response = $this->send('POST', "nodes/{$nodes[$parent]->ID}/children", ['ClassName' => HierarchyNode::class, 'Title' => 'X']);
        $this->assertSingleError($status, $code, $response);
        $this->assertSame(3, $this->nodeCount());
    }

    public function testOtherKeysOfAChildCreateGoThroughTheFormOfTheNewRecord(): void
    {
        $parent = $this->createNode('P');
        $this->actAs('administrator');
        $response = $this->send('POST', "nodes/{$parent->ID}/children", ['ClassName' => HierarchyNode::class, 'Title' => 'X', 'Nope' => 1]);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Nope');
        $this->assertSame(1, $this->nodeCount());
    }

    public function testTheChildrenListHoldsTheViewableChildrenInOrderWithTheAncestorsMeta(): void
    {
        $root = $this->createNode('R');
        $parent = $this->createNode('A', 1, $root);
        $second = $this->createNode('C2', 2, $parent);
        $first = $this->createNode('C1', 1, $parent);
        $this->createNode('Hidden', 3, $parent);
        $this->createNode('G', 1, $first);
        $this->actAs('administrator');
        $response = $this->send('GET', "nodes/{$parent->ID}/children", null, 'paged-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame([$this->idOf($first), $this->idOf($second)], $this->idsOf($response));
        $this->assertSame(2, $body['total']);
        $this->assertSame(20, $body['limit']);
        $this->assertSame(0, $body['offset']);
        $this->assertArrayNotHasKey('can', $body);
        $this->assertSame(['ancestors' => [$this->ref($root), $this->ref($parent)]], $body['meta']);
        $this->assertTrue($body['items'][0]['meta']['hasChildren']);
        $this->assertFalse($body['items'][1]['meta']['hasChildren']);
        foreach ($body['items'] as $item) {
            $this->assertArrayNotHasKey('ancestors', $item['meta']);
        }
        $this->assertStringContainsString('private', (string) $response->getHeader('Cache-Control'));
    }

    public function testTheChildrenListPagesWithAtAndAtOfAHiddenChildIsInvalidPaging(): void
    {
        $parent = $this->createNode('A');
        $second = $this->createNode('C2', 2, $parent);
        $this->createNode('C1', 1, $parent);
        $hidden = $this->createNode('Hidden', 3, $parent);
        $this->actAs('administrator');
        $response = $this->send('GET', "nodes/{$parent->ID}/children?limit=1&at={$second->ID}", null, 'paged-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(1, $body['offset']);
        $this->assertSame(1, $body['limit']);
        $this->assertSame(2, $body['total']);
        $this->assertSame([$this->idOf($second)], $this->idsOf($response));
        $this->assertSame(['ancestors' => [$this->ref($parent)]], $body['meta']);
        $response = $this->send('GET', "nodes/{$parent->ID}/children?limit=1&at={$hidden->ID}", null, 'paged-list');
        $this->assertSingleError(400, 'invalid_paging', $response);
    }

    public function testAnAncestorTheUserCannotViewIsLeftOutOfBothChains(): void
    {
        $root = $this->createNode('Hidden');
        $parent = $this->createNode('A', 1, $root);
        $child = $this->createNode('C', 1, $parent);
        $this->actAs('administrator');
        $response = $this->send('GET', "nodes/{$parent->ID}/children", null, 'paged-list');
        $this->assertStatus(200, $response);
        $this->assertSame(['ancestors' => [$this->ref($parent)]], $this->decode($response)['meta']);
        $this->assertSame([$this->idOf($child)], $this->idsOf($response));
        $response = $this->send('GET', "nodes/{$child->ID}");
        $this->assertStatus(200, $response);
        $this->assertSame([$this->ref($parent)], $this->decode($response)['meta']['ancestors']);
    }

    public static function provideNoChildrenRoute(): array
    {
        return [
            'zero' => [
                'id' => '0',
            ],
            'missing record' => [
                'id' => '999999',
            ],
            'unviewable record' => [
                'id' => 'hidden',
            ],
        ];
    }

    #[DataProvider('provideNoChildrenRoute')]
    public function testNoChildrenRoute(string $id): void
    {
        $hidden = $this->createNode('Hidden');
        $this->createNode('Child', 1, $hidden);
        $this->actAs('administrator');
        $id = $id === 'hidden' ? (string) $hidden->ID : $id;
        $this->assertSingleError(404, 'not_found', $this->send('GET', "nodes/$id/children", null, 'paged-list'));
    }

    public function testHasChildrenIgnoresCanViewOfTheChildren(): void
    {
        $parent = $this->createNode('A');
        $this->createNode('Hidden', 1, $parent);
        $this->actAs('administrator');
        $list = $this->send('GET', 'nodes?filter[ParentID]=0', null, 'paged-list');
        $this->assertStatus(200, $list);
        $this->assertTrue($this->decode($list)['items'][0]['meta']['hasChildren']);
        $record = $this->send('GET', "nodes/{$parent->ID}");
        $this->assertStatus(200, $record);
        $this->assertTrue($this->decode($record)['meta']['hasChildren']);
        $children = $this->send('GET', "nodes/{$parent->ID}/children", null, 'paged-list');
        $this->assertStatus(200, $children);
        $body = $this->decode($children);
        $this->assertSame([], $body['items']);
        $this->assertSame(0, $body['total']);
        $this->assertSame(['ancestors' => [$this->ref($parent)]], $body['meta']);
    }

    public function testHasChildrenIsOnEveryRowAndRecordAndAncestorsOnRecordsOnly(): void
    {
        $first = $this->createNode('R1', 1);
        $second = $this->createNode('R2', 2);
        $child = $this->createNode('K', 1, $first);
        $this->actAs('administrator');
        $list = $this->send('GET', 'nodes?filter[ParentID]=0', null, 'paged-list');
        $this->assertStatus(200, $list);
        $items = $this->decode($list)['items'];
        $this->assertSame([$this->idOf($first), $this->idOf($second)], $this->idsOf($list));
        $this->assertSame([true, false], array_column(array_column($items, 'meta'), 'hasChildren'));
        foreach ($items as $item) {
            $this->assertArrayNotHasKey('ancestors', $item['meta']);
        }
        $record = $this->send('GET', "nodes/{$first->ID}");
        $this->assertStatus(200, $record);
        $this->assertTrue($this->decode($record)['meta']['hasChildren']);
        $this->assertSame([], $this->decode($record)['meta']['ancestors']);
        $record = $this->send('GET', "nodes/{$child->ID}");
        $this->assertStatus(200, $record);
        $this->assertFalse($this->decode($record)['meta']['hasChildren']);
        $this->assertSame([$this->ref($first)], $this->decode($record)['meta']['ancestors']);
    }

    public function testAResourceThatIsNotAHierarchyCarriesNeitherMetaKey(): void
    {
        $plain = HierarchyPlain::create(['Title' => 'X']);
        $plain->write();
        $this->actAs('administrator');
        $list = $this->send('GET', 'plains', null, 'paged-list');
        $this->assertStatus(200, $list);
        $record = $this->send('GET', "plains/{$plain->ID}");
        $this->assertStatus(200, $record);
        foreach ([$this->decode($list)['items'][0]['meta'], $this->decode($record)['meta']] as $meta) {
            $this->assertArrayNotHasKey('hasChildren', $meta);
            $this->assertArrayNotHasKey('ancestors', $meta);
        }
    }

    public static function provideAHierarchyResourceRefusesItsSortKeyAndGroupFieldInAPatch(): array
    {
        return [
            'sort key' => [
                'body' => ['Sort' => 2],
                'field' => 'Sort',
            ],
            'group field' => [
                'body' => ['ParentID' => 'Q'],
                'field' => 'ParentID',
            ],
            'sort key with another key' => [
                'body' => ['Title' => 'New', 'Sort' => 2],
                'field' => 'Sort',
            ],
        ];
    }

    #[DataProvider('provideAHierarchyResourceRefusesItsSortKeyAndGroupFieldInAPatch')]
    public function testAHierarchyResourceRefusesItsSortKeyAndGroupFieldInAPatch(array $body, string $field): void
    {
        $parent = $this->createNode('P');
        $child = $this->createNode('C', 1, $parent);
        $sibling = $this->createNode('D', 2, $parent);
        $other = $this->createNode('Q');
        $body = array_map(fn ($value) => $value === 'Q' ? $other->ID : $value, $body);
        $this->actAs('administrator');
        $response = $this->send('PATCH', "nodes/{$child->ID}", $body);
        $this->assertSingleError(422, 'field_not_writable', $response, $field);
        $storedChild = HierarchyNode::get()->byID($child->ID);
        $this->assertSame('C', $storedChild->Title);
        $this->assertSame((string) $parent->ID, (string) $storedChild->ParentID);
        $this->assertSame(1, intval($storedChild->Sort));
        $this->assertSame(2, intval(HierarchyNode::get()->byID($sibling->ID)->Sort));
    }

    public function testAPatchOfOtherFieldsOnAHierarchyRecordStillWorks(): void
    {
        $parent = $this->createNode('P');
        $child = $this->createNode('C', 1, $parent);
        $this->actAs('administrator');
        $response = $this->send('PATCH', "nodes/{$child->ID}", ['Title' => 'New']);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame('New', $body['Title']);
        $this->assertSame($this->idOf($parent), $body['ParentID']);
        $stored = HierarchyNode::get()->byID($child->ID);
        $this->assertSame('New', $stored->Title);
        $this->assertSame(1, intval($stored->Sort));
    }

    public static function provideQueryCountDoesNotGrowWithRows(): array
    {
        return [
            'children' => [
                'below' => true,
            ],
            'root' => [
                'below' => false,
            ],
        ];
    }

    #[DataProvider('provideQueryCountDoesNotGrowWithRows')]
    public function testQueryCountDoesNotGrowWithRows(bool $below): void
    {
        $parent = $below ? $this->createNode('A') : null;
        $url = $below ? "nodes/{$parent->ID}/children" : 'nodes?filter[ParentID]=0';
        $this->actAs('administrator');
        $createRows = function (int $count) use ($parent): void {
            for ($i = 0; $i < $count; $i++) {
                $this->createNode("Child of $i", 1, $this->createNode("Row $i", $i, $parent));
            }
        };
        $createRows(2);
        $this->send('GET', $url, null, 'paged-list');
        $small = $this->send('GET', $url, null, 'paged-list');
        $this->assertStatus(200, $small);
        $createRows(8);
        $large = $this->send('GET', $url, null, 'paged-list');
        $this->assertStatus(200, $large);
        $this->assertCount(2, $this->decode($small)['items']);
        $this->assertCount(10, $this->decode($large)['items']);
        $this->assertGreaterThan(0, $this->queryCountOf($small));
        $this->assertSame($this->queryCountOf($small), $this->queryCountOf($large));
        $this->assertSame([true], array_unique(array_column(array_column($this->decode($large)['items'], 'meta'), 'hasChildren')));
    }
}
