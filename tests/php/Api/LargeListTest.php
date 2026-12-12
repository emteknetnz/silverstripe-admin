<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Versioned\Versioned;

class LargeListTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Versioned::set_stage(Versioned::DRAFT);
    }

    public function testChildrenPageOfHundredFromManyChildren(): void
    {
        $parent = $this->createPage('Parent');
        $ids = [];
        for ($sort = 1; $sort <= 120; $sort++) {
            $ids[$sort] = $this->createPage($this->childTitle($sort), $parent->ID, $sort)->ID;
        }
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$parent->ID}/children", ['limit' => 100]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(100, $body['items']);
        $this->assertSame(120, $body['total']);
        $this->assertSame(100, $body['limit']);
        $this->assertSame(0, $body['offset']);
        $this->assertSame(array_slice(array_values($ids), 0, 100), array_column($body['items'], 'ID'));
    }

    public function testChildrenTheEditorCannotViewAreLeftOutOfItemsAndTotal(): void
    {
        $parent = $this->createPage('Parent');
        $ids = [];
        for ($sort = 1; $sort <= 5; $sort++) {
            $ids[$sort] = $this->createPage($this->childTitle($sort), $parent->ID, $sort, in_array($sort, [2, 4]))->ID;
        }
        $this->actAs('editor');
        $body = $this->decode($this->apiGet("cms/pages/{$parent->ID}/children", ['limit' => 100]));
        $this->assertSame([$ids[1], $ids[3], $ids[5]], array_column($body['items'], 'ID'));
        $this->assertSame(3, $body['total']);
        $this->actAs('admin');
        $body = $this->decode($this->apiGet("cms/pages/{$parent->ID}/children", ['limit' => 100]));
        $this->assertSame(array_values($ids), array_column($body['items'], 'ID'));
        $this->assertSame(5, $body['total']);
    }

    public static function provideFilterApiViewableAgreesWithCanView(): array
    {
        return [
            'editor' => [
                'role' => 'editor',
                'expectedKeys' => ['A', 'B', 'C', 'D'],
            ],
            'viewer' => [
                'role' => 'viewer',
                'expectedKeys' => ['A', 'B', 'E'],
            ],
            'none' => [
                'role' => 'none',
                'expectedKeys' => [],
            ],
        ];
    }

    #[DataProvider('provideFilterApiViewableAgreesWithCanView')]
    public function testFilterApiViewableAgreesWithCanView(string $role, array $expectedKeys): void
    {
        $pages = [];
        $pages['A'] = $this->createPage('Page A');
        $pages['A']->CanViewType = 'Anyone';
        $pages['A']->write();
        $pages['B'] = $this->createPage('Page B');
        $pages['B']->CanViewType = 'LoggedInUsers';
        $pages['B']->write();
        $pages['C'] = $this->createPage('Page C');
        $pages['C']->CanViewType = 'OnlyTheseUsers';
        $pages['C']->write();
        $pages['C']->ViewerGroups()->add($this->findGroup('api-editor'));
        $pages['D'] = $this->createPage('Page D', $pages['C']->ID);
        $pages['E'] = $this->createPage('Page E');
        $pages['E']->CanViewType = 'OnlyTheseUsers';
        $pages['E']->write();
        $pages['E']->ViewerGroups()->add($this->findGroup('api-viewer'));
        $idByKey = array_map(fn (Page $page) => $page->ID, $pages);
        $records = SiteTree::get()->byIDs(array_values($idByKey))->sort('ID')->toArray();
        $member = Member::get()->find('Email', "$role@example.com");
        $expected = [];
        foreach ($records as $record) {
            if ($record->canView($member)) {
                $expected[] = $record->ID;
            }
        }
        $this->assertSame(array_map(fn (string $key) => $idByKey[$key], $expectedKeys), $expected);
        $actual = array_map(fn (SiteTree $record) => $record->ID, array_values(SiteTree::singleton()->filterApiViewable($records, $member)));
        $this->assertSame($expected, $actual);
    }

    public function testFilterApiViewableQueryCountDoesNotGrowWithRecords(): void
    {
        $parent = $this->createPage('Parent');
        for ($sort = 1; $sort <= 300; $sort++) {
            $this->createPage($this->childTitle($sort), $parent->ID, $sort, $sort % 10 === 0);
        }
        $all = SiteTree::get()->filter('ParentID', $parent->ID)->sort('Sort')->toArray();
        $first30 = array_slice($all, 0, 30);
        $editor = Member::get()->find('Email', 'editor@example.com');
        $counter = new QueryCounter();
        $counter->start();
        SiteTree::singleton()->filterApiViewable($first30, $editor);
        $counter->stop();
        $count30 = $counter->getCount();
        $counter = new QueryCounter();
        $counter->start();
        $viewable = SiteTree::singleton()->filterApiViewable($all, $editor);
        $counter->stop();
        $this->assertLessThanOrEqual($count30 + 5, $counter->getCount());
        $this->assertCount(270, $viewable);
    }

    public function testStatusAndHasChildrenAreRightOnAPageOfItems(): void
    {
        $parent = $this->createPage('Parent');
        $draft = $this->createPage('Draft one', $parent->ID, 1);
        $published = $this->createPage('Published one', $parent->ID, 2);
        $published->publishRecursive();
        $modified = $this->createPage('Modified one', $parent->ID, 3);
        $modified->publishRecursive();
        $modified->Title = 'Modified one changed';
        $modified->write();
        $this->createPage('Hidden grandchild', $published->ID, 1, true);
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$parent->ID}/children", ['limit' => 100]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(3, $body['total']);
        $items = array_column($body['items'], null, 'ID');
        $this->assertSame('draft', $items[$draft->ID]['meta']['status']);
        $this->assertFalse($items[$draft->ID]['meta']['hasChildren']);
        $this->assertSame('published', $items[$published->ID]['meta']['status']);
        $this->assertTrue($items[$published->ID]['meta']['hasChildren']);
        $this->assertSame('modified', $items[$modified->ID]['meta']['status']);
        $this->assertFalse($items[$modified->ID]['meta']['hasChildren']);
    }

    public function testAtHoldsTheNamedChildAndAnswersItsOffset(): void
    {
        [$parent, $ids] = $this->createChildrenWithEveryTenthHidden();
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$parent->ID}/children", ['at' => $ids[83], 'limit' => 50]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(50, $body['offset']);
        $this->assertSame(50, $body['limit']);
        $this->assertSame(90, $body['total']);
        $this->assertCount(40, $body['items']);
        $itemIDs = array_column($body['items'], 'ID');
        $this->assertSame($ids[56], $itemIDs[0]);
        $this->assertSame($ids[83], $itemIDs[24]);
        $hiddenIDs = array_filter($ids, fn (int $sort) => $sort % 10 === 0, ARRAY_FILTER_USE_KEY);
        $this->assertSame([], array_intersect($itemIDs, $hiddenIDs));
    }

    public function testAtTogetherWithOffsetIsInvalidPaging(): void
    {
        $parent = $this->createPage('Parent');
        $ids = [];
        for ($sort = 1; $sort <= 3; $sort++) {
            $ids[$sort] = $this->createPage($this->childTitle($sort), $parent->ID, $sort)->ID;
        }
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$parent->ID}/children", ['at' => $ids[2], 'offset' => 0, 'limit' => 50]);
        $this->assertApiError($response, 400, 'invalid_paging');
    }

    public static function provideAtOutsideVisibleListIsInvalidPaging(): array
    {
        return [
            'hidden child' => ['at' => '{hidden}'],
            'missing ID' => ['at' => '{missing}'],
            'not a number' => ['at' => 'abc'],
        ];
    }

    #[DataProvider('provideAtOutsideVisibleListIsInvalidPaging')]
    public function testAtOutsideVisibleListIsInvalidPaging(string $at): void
    {
        [$parent, $ids] = $this->createChildrenWithEveryTenthHidden();
        $at = match ($at) {
            '{hidden}' => (string) $ids[10],
            '{missing}' => (string) (SiteTree::get()->max('ID') + 1000),
            default => $at,
        };
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$parent->ID}/children", ['at' => $at, 'limit' => 50]);
        $this->assertApiError($response, 400, 'invalid_paging');
        $this->assertStringNotContainsString('Child 010', $response->getBody());
    }

    public function testChildrenResponseCarriesAncestors(): void
    {
        [$root, $parent, $child] = $this->createAncestorChain();
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$parent->ID}/children");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([
            ['ID' => $root->ID, 'Title' => 'Ancestor root'],
            ['ID' => $parent->ID, 'Title' => 'Ancestor parent'],
        ], $body['meta']['ancestors']);
        $this->assertSame([$child->ID], array_column($body['items'], 'ID'));
    }

    public function testSingleRecordCarriesAncestorsWithoutItself(): void
    {
        [$root, $parent, $child] = $this->createAncestorChain();
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$child->ID}");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([
            ['ID' => $root->ID, 'Title' => 'Ancestor root'],
            ['ID' => $parent->ID, 'Title' => 'Ancestor parent'],
        ], $this->decode($response)['meta']['ancestors']);
        $response = $this->apiGet("cms/pages/{$root->ID}");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $this->decode($response)['meta']['ancestors']);
    }

    public function testAncestorTheUserCannotViewIsLeftOutOfAncestors(): void
    {
        $secretRoot = $this->createPage('Secret root', 0, 1, true);
        $openParent = $this->createPage('Open parent', $secretRoot->ID);
        $openParent->CanViewType = 'Anyone';
        $openParent->write();
        $this->createPage('Open child', $openParent->ID);
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$openParent->ID}/children");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([['ID' => $openParent->ID, 'Title' => 'Open parent']], $this->decode($response)['meta']['ancestors']);
        $this->assertStringNotContainsString('Secret root', $response->getBody());
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode($response->getBody(), true);
    }

    private function childTitle(int $sort): string
    {
        return 'Child ' . str_pad((string) $sort, 3, '0', STR_PAD_LEFT);
    }

    private function findGroup(string $code): Group
    {
        return Group::get()->find('Code', $code);
    }

    private function createPage(string $title, int $parentID = 0, int $sort = 1, bool $isHidden = false): Page
    {
        $page = Page::create(['Title' => $title, 'ParentID' => $parentID, 'Sort' => $sort, 'CanViewType' => 'Inherit']);
        if ($isHidden) {
            $page->CanViewType = 'OnlyTheseUsers';
        }
        $page->write();
        if ($isHidden) {
            $page->ViewerGroups()->add($this->findGroup('api-admin'));
        }
        return $page;
    }

    /** @return array{Page, array<int, int>} */
    private function createChildrenWithEveryTenthHidden(): array
    {
        $parent = $this->createPage('Parent');
        $ids = [];
        for ($sort = 1; $sort <= 100; $sort++) {
            $ids[$sort] = $this->createPage($this->childTitle($sort), $parent->ID, $sort, $sort % 10 === 0)->ID;
        }
        return [$parent, $ids];
    }

    /** @return Page[] */
    private function createAncestorChain(): array
    {
        $root = $this->createPage('Ancestor root');
        $parent = $this->createPage('Ancestor parent', $root->ID);
        $child = $this->createPage('Ancestor child', $parent->ID);
        return [$root, $parent, $child];
    }
}
