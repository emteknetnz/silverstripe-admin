<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\CMS\Api\DuplicatePageHandler;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Versioned\Versioned;
use stdClass;
use Symbiote\QueuedJobs\DataObjects\QueuedJobDescriptor;
use Symbiote\QueuedJobs\Services\QueuedJobService;
use BlocksPage;
use MyBlock;
use Page;

class DuplicateApiTest extends ApiTestCase
{
    private const PAGE_PATTERN = '#/admin/api/cms/pages/(\d+)$#';

    private const JOB_PATTERN = '#/admin/api/admin/jobs/(\d+)$#';

    private int $sectionID = 0;

    private int $leafID = 0;

    private int $branchID = 0;

    private int $firstID = 0;

    private int $secondID = 0;

    private int $grandchildID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(QueuedJobService::class, 'memory_limit', '2G');
        $section = Page::create(['Title' => 'Section', 'ParentID' => 0]);
        $section->write();
        $this->sectionID = (int) $section->ID;
        $leaf = Page::create(['Title' => 'Leaf', 'URLSegment' => 'leaf', 'ParentID' => $this->sectionID]);
        $leaf->write();
        $this->leafID = (int) $leaf->ID;
        $branch = Page::create(['Title' => 'Branch', 'ParentID' => $this->sectionID]);
        $branch->write();
        $this->branchID = (int) $branch->ID;
        $second = Page::create(['Title' => 'Second', 'Sort' => 2, 'ParentID' => $this->branchID]);
        $second->write();
        $this->secondID = (int) $second->ID;
        $first = Page::create(['Title' => 'First', 'Sort' => 1, 'ParentID' => $this->branchID]);
        $first->write();
        $this->firstID = (int) $first->ID;
        $grandchild = Page::create(['Title' => 'Grandchild', 'ParentID' => $this->firstID]);
        $grandchild->write();
        $this->grandchildID = (int) $grandchild->ID;
    }

    public function testDuplicateOfPublishedLeafAnswersCreatedWithDraftCopyUnderSameParent(): void
    {
        SiteTree::get()->byID($this->leafID)->publishRecursive();
        $before = $this->draftCount();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->leafID}:duplicate", new stdClass());
        $this->assertSame(201, $response->getStatusCode());
        $newID = $this->newPageID($response);
        $this->assertNotSame($this->leafID, $newID);
        $body = $this->decode($response);
        $this->assertSame($newID, $body['ID']);
        $this->assertSame('Leaf', $body['Title']);
        $this->assertSame('draft', $body['meta']['status']);
        $this->assertSame($before + 1, $this->draftCount());
        $this->assertSame(0, $this->countLiveRows($newID));
        $copy = SiteTree::get()->byID($newID);
        $this->assertSame($this->sectionID, (int) $copy->ParentID);
        $this->assertNotSame('', (string) $copy->URLSegment);
        $this->assertNotSame('leaf', $copy->URLSegment);
        $this->assertSame('leaf', SiteTree::get()->byID($this->leafID)->URLSegment);
    }

    public function testWithChildrenCopiesTheSubtreeWithShapeAndSiblingOrder(): void
    {
        $before = $this->draftCount();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->branchID}:duplicate", ['withChildren' => true]);
        $this->assertSame(201, $response->getStatusCode());
        $newID = $this->newPageID($response);
        $this->assertNotSame($this->branchID, $newID);
        $this->assertSame($before + 4, $this->draftCount());
        $copy = SiteTree::get()->byID($newID);
        $this->assertSame($this->sectionID, (int) $copy->ParentID);
        $this->assertSame('Branch', $copy->Title);
        $children = SiteTree::get()->filter('ParentID', $newID)->sort('Sort');
        $this->assertSame(['First', 'Second'], $children->column('Title'));
        $this->assertEmpty(array_intersect($children->column('ID'), [$this->firstID, $this->secondID]));
        $firstCopy = $children->first();
        $secondCopy = $children->last();
        $grandchildren = SiteTree::get()->filter('ParentID', $firstCopy->ID);
        $this->assertSame(['Grandchild'], $grandchildren->column('Title'));
        $this->assertNotSame($this->grandchildID, (int) $grandchildren->first()->ID);
        $this->assertSame(0, SiteTree::get()->filter('ParentID', $secondCopy->ID)->count());
        $this->assertSame($this->branchID, (int) SiteTree::get()->byID($this->firstID)->ParentID);
        $this->assertSame($this->branchID, (int) SiteTree::get()->byID($this->secondID)->ParentID);
        $this->assertSame($this->firstID, (int) SiteTree::get()->byID($this->grandchildID)->ParentID);
    }

    public function testBlocksPageCopyGetsNewAreaAndNewBlocksWithOriginalsUnchanged(): void
    {
        Versioned::set_stage(Versioned::DRAFT);
        $page = BlocksPage::create(['Title' => 'Blocks', 'ParentID' => $this->sectionID]);
        $page->write();
        $areaID = (int) $page->ElementalAreaID;
        $original = [];
        foreach (['B1', 'B2'] as $title) {
            $block = MyBlock::create(['ParentID' => $areaID, 'Title' => $title]);
            $block->write();
            $original[] = (int) $block->ID;
        }
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$page->ID}:duplicate", new stdClass());
        $this->assertSame(201, $response->getStatusCode());
        $copy = BlocksPage::get()->byID($this->newPageID($response));
        $newAreaID = (int) $copy->ElementalAreaID;
        $this->assertGreaterThan(0, $newAreaID);
        $this->assertNotSame($areaID, $newAreaID);
        $newBlocks = MyBlock::get()->filter('ParentID', $newAreaID)->sort('Sort');
        $this->assertSame(['B1', 'B2'], $newBlocks->column('Title'));
        $this->assertEmpty(array_intersect(array_map('intval', $newBlocks->column('ID')), $original));
        $originalBlocks = MyBlock::get()->filter('ParentID', $areaID)->sort('Sort');
        $this->assertSame($original, array_map('intval', $originalBlocks->column('ID')));
        $this->assertSame(['B1', 'B2'], $originalBlocks->column('Title'));
        $this->assertSame($areaID, (int) BlocksPage::get()->byID($page->ID)->ElementalAreaID);
    }

    public static function provideDescendantTheEditorCannotViewRefusesTheWholeCopy(): array
    {
        return [
            'hidden child' => [
                'hidden' => 'child',
            ],
            'hidden grandchild' => [
                'hidden' => 'grandchild',
            ],
        ];
    }

    #[DataProvider('provideDescendantTheEditorCannotViewRefusesTheWholeCopy')]
    public function testDescendantTheEditorCannotViewRefusesTheWholeCopy(string $hidden): void
    {
        $page = $this->hideFromEditor($hidden === 'child' ? $this->secondID : $this->grandchildID);
        $this->assertFalse($page->canView($this->member('editor')));
        $before = $this->draftCount();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->branchID}:duplicate", ['withChildren' => true]);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame($before, $this->draftCount());
        $this->assertSame(1, SiteTree::get()->filter(['Title' => 'Branch'])->count());
    }

    public function testWithoutWithChildrenAHiddenChildDoesNotMatter(): void
    {
        $this->hideFromEditor($this->secondID);
        $before = $this->draftCount();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->branchID}:duplicate", new stdClass());
        $this->assertSame(201, $response->getStatusCode());
        $this->assertSame($before + 1, $this->draftCount());
        $this->assertSame(0, SiteTree::get()->filter('ParentID', $this->newPageID($response))->count());
    }

    public function testViewerIsRefusedBelowAParentItCannotAddChildrenTo(): void
    {
        $this->assertFalse(SiteTree::get()->byID($this->sectionID)->canAddChildren($this->member('viewer')));
        $before = $this->draftCount();
        $this->actAs('viewer');
        $response = $this->apiPost("cms/pages/{$this->leafID}:duplicate", new stdClass());
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame($before, $this->draftCount());
    }

    public static function provideInvalidBodyIsUnprocessableAndCopiesNothing(): array
    {
        return [
            'withChildren not a bool' => [
                'body' => ['withChildren' => 'yes'],
                'code' => 'validation_failed',
                'field' => 'withChildren',
            ],
            'withChildren as 1' => [
                'body' => ['withChildren' => 1],
                'code' => 'validation_failed',
                'field' => 'withChildren',
            ],
            'withChildren null' => [
                'body' => ['withChildren' => null],
                'code' => 'validation_failed',
                'field' => 'withChildren',
            ],
            'extra key' => [
                'body' => ['Title' => 'Other'],
                'code' => 'field_not_writable',
                'field' => 'Title',
            ],
        ];
    }

    #[DataProvider('provideInvalidBodyIsUnprocessableAndCopiesNothing')]
    public function testInvalidBodyIsUnprocessableAndCopiesNothing(array $body, string $code, string $field): void
    {
        $before = $this->draftCount();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->leafID}:duplicate", $body);
        $this->assertApiError($response, 422, $code, $field);
        $this->assertSame($before, $this->draftCount());
    }

    public function testDuplicateOnTheLiveStageIsRefusedAsPublishIs(): void
    {
        SiteTree::get()->byID($this->sectionID)->publishRecursive();
        SiteTree::get()->byID($this->leafID)->publishRecursive();
        $before = $this->draftCount();
        $this->actAs('editor');
        $publish = $this->apiPost("cms/pages/{$this->leafID}:publish?stage=Live", new stdClass());
        $response = $this->apiPost("cms/pages/{$this->leafID}:duplicate?stage=Live", new stdClass());
        $this->assertGreaterThanOrEqual(400, $response->getStatusCode());
        $this->assertSame($publish->getStatusCode(), $response->getStatusCode());
        $this->assertSame($this->decode($publish)['errors'][0]['code'], $this->decode($response)['errors'][0]['code'] ?? null);
        $this->assertSame($before, $this->draftCount());
    }

    public function testMissingPageIsNotFound(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('cms/pages/999999:duplicate', new stdClass());
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testCopyAboveSyncLimitIsAJobWhoseResultNamesTheNewPage(): void
    {
        Config::modify()->set(DuplicatePageHandler::class, 'sync_limit', 1);
        $before = $this->draftCount();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->branchID}:duplicate", ['withChildren' => true]);
        $this->assertSame(202, $response->getStatusCode());
        $location = (string) $response->getHeader('Location');
        $this->assertMatchesRegularExpression(DuplicateApiTest::JOB_PATTERN, $location);
        preg_match(DuplicateApiTest::JOB_PATTERN, $location, $matches);
        $jobID = (int) $matches[1];
        $body = $this->decode($response);
        $this->assertSame($jobID, $body['id']);
        $this->assertSame('queued', $body['status']);
        $this->assertSame($before, $this->draftCount());
        $this->assertSame((int) $this->member('editor')->ID, (int) QueuedJobDescriptor::get()->byID($jobID)->RunAsID);
        QueuedJobService::singleton()->runJob($jobID);
        $job = $this->apiGet("admin/jobs/$jobID");
        $this->assertSame(200, $job->getStatusCode());
        $jobBody = $this->decode($job);
        $this->assertSame('complete', $jobBody['status']);
        $this->assertIsString($jobBody['links']['target']);
        $this->assertMatchesRegularExpression(DuplicateApiTest::PAGE_PATTERN, $jobBody['links']['target']);
        preg_match(DuplicateApiTest::PAGE_PATTERN, $jobBody['links']['target'], $targetMatches);
        $targetID = (int) $targetMatches[1];
        $this->assertNotContains($targetID, [$this->branchID, $this->firstID, $this->secondID, $this->grandchildID]);
        $target = SiteTree::get()->byID($targetID);
        $this->assertNotNull($target);
        $this->assertSame('Branch', $target->Title);
        $this->assertSame($this->sectionID, (int) $target->ParentID);
        $this->assertSame(2, SiteTree::get()->filter('ParentID', $targetID)->count());
        $this->assertSame($before + 4, $this->draftCount());
    }

    public function testCopyAtExactlySyncLimitRunsInTheRequest(): void
    {
        Config::modify()->set(DuplicatePageHandler::class, 'sync_limit', 4);
        $jobsBefore = QueuedJobDescriptor::get()->count();
        $before = $this->draftCount();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->branchID}:duplicate", ['withChildren' => true]);
        $this->assertSame(201, $response->getStatusCode());
        $this->assertSame($before + 4, $this->draftCount());
        $this->assertSame($jobsBefore, QueuedJobDescriptor::get()->count());
    }

    public function testJobWithoutWithChildrenCopiesOnlyThePage(): void
    {
        Config::modify()->set(DuplicatePageHandler::class, 'sync_limit', 0);
        $before = $this->draftCount();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->branchID}:duplicate", new stdClass());
        $this->assertSame(202, $response->getStatusCode());
        $this->assertSame($before, $this->draftCount());
        preg_match(DuplicateApiTest::JOB_PATTERN, (string) $response->getHeader('Location'), $matches);
        QueuedJobService::singleton()->runJob((int) $matches[1]);
        $this->assertSame($before + 1, $this->draftCount());
    }

    public function testHiddenDescendantIsRefusedInTheRequestEvenAboveSyncLimit(): void
    {
        $this->hideFromEditor($this->secondID);
        Config::modify()->set(DuplicatePageHandler::class, 'sync_limit', 1);
        $jobsBefore = QueuedJobDescriptor::get()->count();
        $before = $this->draftCount();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->branchID}:duplicate", ['withChildren' => true]);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame($jobsBefore, QueuedJobDescriptor::get()->count());
        $this->assertSame($before, $this->draftCount());
    }

    private function hideFromEditor(int $pageID): SiteTree
    {
        $group = Group::create(['Title' => 'Hidden']);
        $group->write();
        $page = SiteTree::get()->byID($pageID);
        $page->CanViewType = 'OnlyTheseUsers';
        $page->write();
        $page->ViewerGroups()->add($group);
        return SiteTree::get()->byID($pageID);
    }

    private function member(string $role): Member
    {
        return Member::get()->filter('Email', "$role@example.com")->first();
    }

    private function draftCount(): int
    {
        return (int) DB::query('SELECT COUNT(*) FROM "SiteTree"')->value();
    }

    private function countLiveRows(int $id): int
    {
        return (int) DB::prepared_query('SELECT COUNT(*) FROM "SiteTree_Live" WHERE "ID" = ?', [$id])->value();
    }

    private function newPageID(HTTPResponse $response): int
    {
        $this->assertMatchesRegularExpression(DuplicateApiTest::PAGE_PATTERN, (string) $response->getHeader('Location'));
        preg_match(DuplicateApiTest::PAGE_PATTERN, (string) $response->getHeader('Location'), $matches);
        return (int) $matches[1];
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
