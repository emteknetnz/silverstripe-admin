<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\SecurityToken;

class PageTreeFixturesTest extends PageApiTestCase
{
    private int $homeID = 0;

    private int $branchID = 0;

    private int $firstChildID = 0;

    private int $thirdChildID = 0;

    private int $deepID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        DBDatetime::set_mock_now('2000-01-01 00:00:00');
        $this->homeID = (int) $this->createPublishedPage('Home')->ID;
        $this->branchID = (int) $this->createPublishedPage('About us')->ID;
        $this->firstChildID = (int) $this->createPublishedPage('History', $this->branchID)->ID;
        $this->createPublishedPage('Team', $this->branchID);
        $this->thirdChildID = (int) $this->createPublishedPage('Careers', $this->branchID)->ID;
        $this->deepID = (int) $this->createPublishedPage('Founders', $this->firstChildID)->ID;
        $this->createPage('Draft news');
        $modified = $this->createPublishedPage('Contact');
        $modified->Title = 'Contact us';
        $modified->write();
        $this->createPublishedPage('Privacy');
        $this->actAs('administrator');
    }

    private function read(string $url, string $schema, string $fixture, int $status = 200): array
    {
        $response = $this->apiRequest('GET', $url, $schema, fixture: $fixture);
        $this->assertStatus($status, $response);
        return $this->decode($response);
    }

    private function childrenUrl(string $query = ''): string
    {
        return $this->pageUrl($this->branchID, '/children') . $query;
    }

    private function ancestorIDs(array $answer): array
    {
        return array_column($answer['meta']['ancestors'], 'ID');
    }

    public function testPagedListPagesRoot(): void
    {
        $answer = $this->read(PageApiTestCase::ROOT . '?filter[ParentID]=0&limit=100', 'paged-list', 'pages-root');
        $this->assertSame(5, $answer['total']);
        $this->assertSame(0, $answer['offset']);
        $this->assertSame(['Home', 'About us', 'Draft news', 'Contact us', 'Privacy'], array_column($answer['items'], 'Title'));
        $meta = array_column($answer['items'], 'meta');
        $this->assertSame(['published', 'published', 'draft', 'modified', 'published'], array_column($meta, 'status'));
        $this->assertSame([false, true, false, false, false], array_column($meta, 'hasChildren'));
    }

    public function testPagedListPagesRootLimited(): void
    {
        $answer = $this->read(PageApiTestCase::ROOT . '?filter[ParentID]=0&limit=2', 'paged-list', 'pages-root-limited');
        $this->assertSame(5, $answer['total']);
        $this->assertSame(0, $answer['offset']);
        $this->assertSame([$this->homeID, $this->branchID], array_column($answer['items'], 'ID'));
    }

    public function testTreeChildrenPagesBranch(): void
    {
        $answer = $this->read($this->childrenUrl(), 'tree-children', 'pages-branch');
        $this->assertSame(3, $answer['total']);
        $this->assertSame(0, $answer['offset']);
        $this->assertSame(['History', 'Team', 'Careers'], array_column($answer['items'], 'Title'));
        $this->assertSame([true, false, false], array_column(array_column($answer['items'], 'meta'), 'hasChildren'));
        $this->assertSame([$this->branchID], $this->ancestorIDs($answer));
    }

    public function testTreeChildrenPagesBranchOffset(): void
    {
        $answer = $this->read($this->childrenUrl('?limit=2&offset=2'), 'tree-children', 'pages-branch-offset');
        $this->assertSame(3, $answer['total']);
        $this->assertSame(2, $answer['offset']);
        $this->assertSame([$this->thirdChildID], array_column($answer['items'], 'ID'));
    }

    public function testTreeChildrenPagesBranchAt(): void
    {
        $answer = $this->read($this->childrenUrl('?limit=2&at=' . $this->thirdChildID), 'tree-children', 'pages-branch-at');
        $this->assertSame(3, $answer['total']);
        $this->assertSame(2, $answer['offset']);
        $this->assertSame([$this->thirdChildID], array_column($answer['items'], 'ID'));
    }

    public function testRecordPagesDeep(): void
    {
        $answer = $this->read($this->pageUrl($this->deepID), 'record', 'pages-deep');
        $this->assertFalse($answer['meta']['hasChildren']);
        $this->assertSame([$this->branchID, $this->firstChildID], $this->ancestorIDs($answer));
    }

    public function testErrorPagesMoveRefused(): void
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $url = $this->pageUrl($this->branchID, ':move');
        $body = ['ParentID' => $this->firstChildID];
        $response = $this->apiRequest('POST', $url, 'error', $body, ['X-SecurityID' => 'jig-token'], 'pages-move-refused');
        $this->assertSingleError(422, 'invalid_parent', $response);
        $this->assertEquals(0, $this->storedDraft($this->branchID)->ParentID);
    }

    public function testErrorPagesAtInvalid(): void
    {
        $answer = $this->read($this->childrenUrl('?at=' . $this->homeID), 'error', 'pages-at-invalid', 400);
        $this->assertSame(['invalid_paging'], array_column($answer['errors'], 'code'));
    }
}
