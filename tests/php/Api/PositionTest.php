<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\PositionTest\PositionGroup;
use SilverStripe\Admin\Tests\Api\PositionTest\PositionItem;
use SilverStripe\Admin\Tests\Api\PositionTest\PositionParent;
use SilverStripe\Admin\Tests\Api\PositionTest\PositionPlain;
use SilverStripe\Admin\Tests\Api\PositionTest\PositionTag;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\Queries\SQLSelect;
use SilverStripe\Security\SecurityToken;

class PositionTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        PositionGroup::class,
        PositionItem::class,
        PositionPlain::class,
        PositionParent::class,
        PositionTag::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $this->servedClasses());
    }

    private function servedClasses(): array
    {
        $module = 'position-test';
        return [
            ['class' => PositionItem::class, 'module' => $module, 'name' => 'items', 'sort' => 'Sort', 'group' => 'GroupID'],
            ['class' => PositionPlain::class, 'module' => $module, 'name' => 'plains'],
            [
                'class' => PositionParent::class,
                'module' => $module,
                'name' => 'parents',
                'relations' => ['Tags' => ['sort' => 'Sort']],
            ],
            ['class' => PositionTag::class, 'module' => $module, 'name' => 'tags'],
        ];
    }

    private function send(
        string $method,
        string $url,
        array|object|string|null $body = null,
        string $schema = 'record'
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, $url, $schema, $body, ['X-SecurityID' => 'jig-token']);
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
        $this->assertSame($field, $errors[0]['field'] ?? null);
    }

    private function createItems(PositionGroup $group, array $sorts): array
    {
        $items = [];
        foreach ($sorts as $title => $sort) {
            $items[$title] = PositionItem::create(['Title' => $title, 'Sort' => $sort, 'GroupID' => $group->ID]);
            $items[$title]->write();
        }
        return $items;
    }

    private function createGroup(): PositionGroup
    {
        $group = PositionGroup::create(['Title' => 'G']);
        $group->write();
        return $group;
    }

    private function orderOf(PositionGroup $group): array
    {
        $order = [];
        foreach (PositionItem::get()->filter('GroupID', $group->ID)->sort('Sort') as $item) {
            $order[$item->Title] = (int) $item->Sort;
        }
        return $order;
    }

    private function createParentWithTags(array $sorts): array
    {
        $parent = PositionParent::create(['Title' => 'P']);
        $parent->write();
        $tags = [];
        foreach ($sorts as $title => $sort) {
            $tags[$title] = PositionTag::create(['Title' => $title]);
            $tags[$title]->write();
            $parent->Tags()->add($tags[$title], ['Sort' => $sort]);
        }
        return [$parent, $tags];
    }

    private function joinSorts(PositionParent $parent): array
    {
        $component = DataObject::getSchema()->manyManyComponent(PositionParent::class, 'Tags');
        $query = SQLSelect::create('*', '"' . $component['join'] . '"', ['"' . $component['parentField'] . '" = ?' => $parent->ID]);
        $sorts = [];
        foreach ($query->execute() as $row) {
            $sorts[PositionTag::get()->byID($row[$component['childField']])->Title] = (int) $row['Sort'];
        }
        asort($sorts);
        return $sorts;
    }

    public function testServedClassReadsTheGroupKey(): void
    {
        $registry = ResourceRegistry::singleton();
        $this->assertSame('GroupID', $registry->findByAddress('position-test', 'items')->getGroupField());
        $this->assertNull($registry->findByAddress('position-test', 'plains')->getGroupField());
    }

    public static function provideSortInAPatchIsThePositionAmongTheSiblingsOfTheGroup(): array
    {
        return [
            'to the front' => ['title' => 'C', 'sort' => 1, 'expected' => ['C' => 1, 'A' => 2, 'B' => 3]],
            'to the end' => ['title' => 'A', 'sort' => 3, 'expected' => ['B' => 1, 'C' => 2, 'A' => 3]],
            'past the end' => ['title' => 'A', 'sort' => 99, 'expected' => ['B' => 1, 'C' => 2, 'A' => 3]],
            'same place' => ['title' => 'B', 'sort' => 2, 'expected' => ['A' => 1, 'B' => 2, 'C' => 3]],
        ];
    }

    #[DataProvider('provideSortInAPatchIsThePositionAmongTheSiblingsOfTheGroup')]
    public function testSortInAPatchIsThePositionAmongTheSiblingsOfTheGroup(string $title, int $sort, array $expected): void
    {
        $group = $this->createGroup();
        $other = $this->createGroup();
        $items = $this->createItems($group, ['A' => 1, 'B' => 2, 'C' => 3]);
        $this->createItems($other, ['D' => 1, 'E' => 2]);
        $this->actAs('administrator');
        $response = $this->send('PATCH', "admin/api/position-test/items/{$items[$title]->ID}", ['Sort' => $sort]);
        $this->assertStatus(200, $response);
        $this->assertSame($expected, $this->orderOf($group));
        $this->assertSame(['D' => 1, 'E' => 2], $this->orderOf($other));
    }

    public function testSiblingsAreRenumberedFromOneAndPositionIsIdempotent(): void
    {
        $group = $this->createGroup();
        $items = $this->createItems($group, ['A' => 10, 'B' => 20, 'C' => 30]);
        $this->actAs('administrator');
        foreach ([1, 2] as $attempt) {
            $this->assertStatus(200, $this->send('PATCH', "admin/api/position-test/items/{$items['B']->ID}", ['Sort' => 1]));
            $this->assertSame(['B' => 1, 'A' => 2, 'C' => 3], $this->orderOf($group));
        }
    }

    public static function provideBadPositionIsValidationFailedAndChangesNothing(): array
    {
        return [
            'zero' => ['value' => 0],
            'negative' => ['value' => -1],
            'fraction' => ['value' => 1.5],
            'text' => ['value' => 'abc'],
            'boolean' => ['value' => true],
        ];
    }

    #[DataProvider('provideBadPositionIsValidationFailedAndChangesNothing')]
    public function testBadPositionIsValidationFailedAndChangesNothing(int|float|string|bool $value): void
    {
        $group = $this->createGroup();
        $items = $this->createItems($group, ['A' => 1, 'B' => 2]);
        $this->actAs('administrator');
        $response = $this->send('PATCH', "admin/api/position-test/items/{$items['B']->ID}", ['Sort' => $value]);
        $this->assertSingleError(422, 'validation_failed', $response, 'Sort');
        $this->assertSame(['A' => 1, 'B' => 2], $this->orderOf($group));
    }

    public function testClassWithoutSortConfigRefusesTheKey(): void
    {
        $first = PositionPlain::create(['Title' => 'P1', 'Sort' => 1]);
        $first->write();
        $second = PositionPlain::create(['Title' => 'P2', 'Sort' => 2]);
        $second->write();
        $this->actAs('administrator');
        $response = $this->send('PATCH', "admin/api/position-test/plains/{$second->ID}", ['Sort' => 1]);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Sort');
        $this->assertSame([1, 2], [(int) PositionPlain::get()->byID($first->ID)->Sort, (int) PositionPlain::get()->byID($second->ID)->Sort]);
    }

    public function testPositionKeyNeedsCanEdit(): void
    {
        $group = $this->createGroup();
        $items = $this->createItems($group, ['A' => 1, 'B' => 2]);
        $this->actAs('editor');
        $response = $this->send('PATCH', "admin/api/position-test/items/{$items['B']->ID}", ['Sort' => 1]);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertSame(['A' => 1, 'B' => 2], $this->orderOf($group));
    }

    public function testPositionAndTheOtherKeysRunInOneTransaction(): void
    {
        $group = $this->createGroup();
        $items = $this->createItems($group, ['A' => 1, 'B' => 2, 'C' => 3]);
        $this->actAs('administrator');
        $url = "admin/api/position-test/items/{$items['C']->ID}";
        $response = $this->send('PATCH', $url, ['Title' => 'Invalid', 'Sort' => 1]);
        $this->assertSingleError(422, 'validation_failed', $response, 'Title');
        $this->assertSame(['A' => 1, 'B' => 2, 'C' => 3], $this->orderOf($group));
        $this->assertSame('C', PositionItem::get()->byID($items['C']->ID)->Title);
        $response = $this->send('PATCH', $url, ['Title' => 'C2', 'Sort' => 1]);
        $this->assertStatus(200, $response);
        $this->assertSame('C2', $this->decode($response)['Title']);
        $this->assertSame(['C2' => 1, 'A' => 2, 'B' => 3], $this->orderOf($group));
    }

    public function testJoinPatchOfASortFieldIsAPositionAmongTheLinkedChildren(): void
    {
        [$parent, $tags] = $this->createParentWithTags(['X' => 1, 'Y' => 2, 'Z' => 3]);
        [$other] = $this->createParentWithTags(['X' => 1]);
        $this->actAs('administrator');
        $response = $this->send('PATCH', "admin/api/position-test/parents/{$parent->ID}/tags/{$tags['Z']->ID}", ['Sort' => 1], 'list-item');
        $this->assertStatus(200, $response);
        $this->assertSame(1, $this->decode($response)['join']['Sort']);
        $this->assertSame(['Z' => 1, 'X' => 2, 'Y' => 3], $this->joinSorts($parent));
        $this->assertSame(['X' => 1], $this->joinSorts($other));
    }

    public static function provideBadPositionInAJoinPatchIsValidationFailed(): array
    {
        return [
            'zero' => ['value' => 0],
            'negative' => ['value' => -3],
        ];
    }

    #[DataProvider('provideBadPositionInAJoinPatchIsValidationFailed')]
    public function testBadPositionInAJoinPatchIsValidationFailed(int $value): void
    {
        [$parent, $tags] = $this->createParentWithTags(['X' => 1, 'Y' => 2]);
        $this->actAs('administrator');
        $response = $this->send('PATCH', "admin/api/position-test/parents/{$parent->ID}/tags/{$tags['Y']->ID}", ['Sort' => $value], 'list-item');
        $this->assertSingleError(422, 'validation_failed', $response, 'Sort');
        $this->assertSame(['X' => 1, 'Y' => 2], $this->joinSorts($parent));
    }
}
