<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Versioned\Versioned;

class ArchiveApiTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate('ArchiveApiTest');
        Config::modify()->set(File::class, 'keep_archived_assets', true);
    }

    protected function tearDown(): void
    {
        DBDatetime::clear_mock_now();
        TestAssetStore::reset();
        parent::tearDown();
    }

    public function testArchivedPageIsListedWithAuthorAndTime(): void
    {
        $this->actAs('editor');
        $page = Page::create(['Title' => 'Archived One', 'URLSegment' => 'archived-one']);
        $page->write();
        $this->actAs('admin');
        $page->doArchive();
        $response = $this->apiGet('versioned/archive');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        foreach (['items', 'total', 'limit', 'offset'] as $key) {
            $this->assertArrayHasKey($key, $body);
        }
        $this->assertSame(1, $body['total']);
        $item = $body['items'][0];
        $this->assertSame('Page', $item['className'] ?? null);
        $this->assertSame((int) $page->ID, $item['id'] ?? null);
        $this->assertSame('cms/pages', $item['resource'] ?? null);
        $this->assertSame('Archived One', $item['title'] ?? null);
        $this->assertSame('admin', $item['archivedBy'] ?? null);
        $this->assertIsString($item['archivedAt'] ?? null);
        $this->assertNotSame('', $item['archivedAt']);
        $this->assertFalse($item['restoreToRoot'] ?? null);
        $this->assertTrue($item['can']['restore'] ?? null);
    }

    public function testLiveOnlyPageIsNotListed(): void
    {
        $this->actAs('admin');
        $page = Page::create(['Title' => 'Live Only', 'URLSegment' => 'live-only']);
        $page->write();
        $page->publishRecursive();
        $page->deleteFromStage(Versioned::DRAFT);
        $response = $this->apiGet('versioned/archive');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(0, $body['total'] ?? null);
        $this->assertNotContains((int) $page->ID, array_column($body['items'] ?? [], 'id'));
    }

    public function testPagesAndFilesAreListedTogether(): void
    {
        $this->actAs('admin');
        $page = $this->archivePage('Mixed Page');
        $file = $this->archiveFile('Mixed File', 'mixed.txt');
        $response = $this->apiGet('versioned/archive');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(2, $body['total'] ?? null);
        $items = [];
        foreach ($body['items'] as $item) {
            $items[$item['resource']] = $item;
        }
        $this->assertSame('Page', $items['cms/pages']['className'] ?? null);
        $this->assertSame((int) $page->ID, $items['cms/pages']['id'] ?? null);
        $this->assertSame(File::class, $items['assets/files']['className'] ?? null);
        $this->assertSame((int) $file->ID, $items['assets/files']['id'] ?? null);
        $this->assertFalse($items['assets/files']['restoreToRoot'] ?? null);
    }

    public function testResourceFilterKeepsOnlyThePage(): void
    {
        $this->actAs('admin');
        $page = $this->archivePage('Mixed Page');
        $this->archiveFile('Mixed File', 'mixed.txt');
        $response = $this->apiGet('versioned/archive', ['filter' => ['resource' => 'cms/pages']]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(1, $body['total'] ?? null);
        $this->assertCount(1, $body['items']);
        $this->assertSame('cms/pages', $body['items'][0]['resource'] ?? null);
        $this->assertSame((int) $page->ID, $body['items'][0]['id'] ?? null);
    }

    public function testUnknownResourceFilterIsRefused(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('versioned/archive', ['filter' => ['resource' => 'foo/bar']]);
        $this->assertApiError($response, 400, 'invalid_filter');
    }

    public function testListIsNewestArchiveFirstAcrossClasses(): void
    {
        $this->actAs('admin');
        DBDatetime::set_mock_now('2025-12-01 10:00:00');
        $pageB = Page::create(['Title' => 'Page B', 'URLSegment' => 'page-b']);
        $pageB->write();
        DBDatetime::set_mock_now('2026-01-01 10:00:00');
        $pageA = $this->archivePage('Page A');
        DBDatetime::set_mock_now('2026-01-02 10:00:00');
        $file = $this->archiveFile('Sorted File', 'sorted.txt');
        DBDatetime::set_mock_now('2026-01-03 10:00:00');
        $pageB->doArchive();
        $response = $this->apiGet('versioned/archive');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $actual = array_map(fn(array $item) => [$item['resource'], $item['id']], $body['items'] ?? []);
        $this->assertSame([
            ['cms/pages', (int) $pageB->ID],
            ['assets/files', (int) $file->ID],
            ['cms/pages', (int) $pageA->ID],
        ], $actual);
    }

    public function testPagingOverArchivedPages(): void
    {
        $this->actAs('admin');
        for ($i = 1; $i <= 25; $i++) {
            $this->archivePage("Paged $i");
        }
        $response = $this->apiGet('versioned/archive', ['limit' => 10, 'offset' => 20]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(5, $body['items'] ?? []);
        $this->assertSame(25, $body['total'] ?? null);
        $this->assertSame(10, $body['limit'] ?? null);
        $this->assertSame(20, $body['offset'] ?? null);
    }

    public function testMemberWithoutArchiveAccessIsRefused(): void
    {
        $this->actAs('admin');
        $page = $this->archivePage('Refused');
        $this->actAs('editor');
        $this->assertApiError($this->apiGet('versioned/archive'), 403, 'forbidden');
        $response = $this->apiPost('versioned/archive:restore', ['resource' => 'cms/pages', 'id' => $page->ID]);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertTrue($this->isArchived(SiteTree::class, $page->ID));
    }

    public function testRestorePutsPageBackOnDraftOnly(): void
    {
        $this->actAs('admin');
        $page = $this->archivePage('Restore Me');
        $response = $this->apiPost('versioned/archive:restore', ['resource' => 'cms/pages', 'id' => $page->ID]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertEqualsCanonicalizing(['resource', 'id', 'movedToRoot', 'links'], array_keys($body));
        $this->assertSame('cms/pages', $body['resource']);
        $this->assertSame((int) $page->ID, $body['id']);
        $this->assertFalse($body['movedToRoot']);
        $this->assertStringEndsWith("admin/api/cms/pages/{$page->ID}", $body['links']['self'] ?? '');
        $this->assertSame($body['links']['self'], $response->getHeader('Location'));
        $read = $this->apiGet("cms/pages/{$page->ID}");
        $this->assertSame(200, $read->getStatusCode());
        $this->assertSame('draft', $this->decode($read)['meta']['status'] ?? null);
        $this->assertNull(Versioned::get_by_stage(SiteTree::class, Versioned::LIVE)->byID($page->ID));
    }

    public function testChildOfArchivedParentRestoresToRoot(): void
    {
        $this->actAs('admin');
        $parent = Page::create(['Title' => 'Parent Page', 'URLSegment' => 'parent-page']);
        $parent->write();
        $child = Page::create(['Title' => 'Child Page', 'URLSegment' => 'child-page', 'ParentID' => $parent->ID]);
        $child->write();
        $child->doArchive();
        $parent->doArchive();
        $items = [];
        foreach ($this->decode($this->apiGet('versioned/archive'))['items'] ?? [] as $item) {
            $items[$item['id']] = $item;
        }
        $this->assertTrue($items[(int) $child->ID]['restoreToRoot'] ?? null);
        $this->assertFalse($items[(int) $parent->ID]['restoreToRoot'] ?? null);
        $response = $this->apiPost('versioned/archive:restore', ['resource' => 'cms/pages', 'id' => $child->ID]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertTrue($this->decode($response)['movedToRoot'] ?? null);
        $restored = Versioned::get_by_stage(SiteTree::class, Versioned::DRAFT)->byID($child->ID);
        $this->assertSame(0, (int) $restored->ParentID);
        $this->assertTrue($this->isArchived(SiteTree::class, $parent->ID));
    }

    public function testRestoringARecordThatIsNotArchivedIsRefused(): void
    {
        $this->actAs('admin');
        $page = $this->archivePage('Restore Twice');
        $payload = ['resource' => 'cms/pages', 'id' => $page->ID];
        $this->assertSame(200, $this->apiPost('versioned/archive:restore', $payload)->getStatusCode());
        $this->assertApiError($this->apiPost('versioned/archive:restore', $payload), 409, 'not_archived');
    }

    public static function provideBadIdIsRefused(): array
    {
        return [
            'not a number' => [
                'id' => 'abc',
            ],
            'no such record' => [
                'id' => 999999,
            ],
        ];
    }

    #[DataProvider('provideBadIdIsRefused')]
    public function testBadIdIsRefused(string|int $id): void
    {
        $this->actAs('admin');
        $response = $this->apiPost('versioned/archive:restore', ['resource' => 'cms/pages', 'id' => $id]);
        $this->assertApiError($response, 422, 'validation_failed', 'id');
    }

    public static function provideBadResourceIsRefused(): array
    {
        return [
            'unserved' => [
                'resource' => 'foo/bar',
            ],
            'served but not versioned' => [
                'resource' => 'framework/members',
            ],
        ];
    }

    #[DataProvider('provideBadResourceIsRefused')]
    public function testBadResourceIsRefused(string $resource): void
    {
        $this->actAs('admin');
        $page = $this->archivePage('Bad Resource');
        $response = $this->apiPost('versioned/archive:restore', ['resource' => $resource, 'id' => $page->ID]);
        $this->assertApiError($response, 422, 'validation_failed', 'resource');
        $this->assertTrue($this->isArchived(SiteTree::class, $page->ID));
    }

    public function testRestoreWithoutCsrfTokenIsRefused(): void
    {
        $this->actAs('admin');
        $page = $this->archivePage('No Token');
        $response = $this->apiPost('versioned/archive:restore', ['resource' => 'cms/pages', 'id' => $page->ID], false);
        $this->assertApiError($response, 403, 'invalid_csrf_token');
        $this->assertTrue($this->isArchived(SiteTree::class, $page->ID));
    }

    public function testResourceWithoutSectionAccessIsLeftOut(): void
    {
        $this->actAs('admin');
        $this->archivePage('Hidden Page');
        $this->archiveFile('Hidden File', 'hidden.txt');
        $this->logInWithPermission(['CMS_ACCESS_ArchiveAdmin', 'CMS_ACCESS_AssetAdmin']);
        $response = $this->apiGet('versioned/archive');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(0, $body['total'] ?? null);
    }

    public function testEditorWithoutEditAllSeesPageButCannotRestoreIt(): void
    {
        $this->actAs('admin');
        $page = $this->archivePage('Editor Archive');
        $this->logInWithPermission(['CMS_ACCESS_CMSMain', 'CMS_ACCESS_ArchiveAdmin']);
        $response = $this->apiGet('versioned/archive');
        $this->assertSame(200, $response->getStatusCode());
        $items = [];
        foreach ($this->decode($response)['items'] ?? [] as $item) {
            $items[$item['id']] = $item;
        }
        $this->assertArrayHasKey((int) $page->ID, $items);
        $this->assertFalse($items[(int) $page->ID]['can']['restore'] ?? null);
        $restore = $this->apiPost('versioned/archive:restore', ['resource' => 'cms/pages', 'id' => $page->ID]);
        $this->assertApiError($restore, 403, 'forbidden');
        $this->assertTrue($this->isArchived(SiteTree::class, $page->ID));
    }

    public function testRestoringAFilePutsItBackOnDraft(): void
    {
        $this->actAs('admin');
        $file = $this->archiveFile('Restore File', 'restore-file.txt');
        $response = $this->apiPost('versioned/archive:restore', ['resource' => 'assets/files', 'id' => $file->ID]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('assets/files', $body['resource'] ?? null);
        $this->assertSame((int) $file->ID, $body['id'] ?? null);
        $this->assertFalse($body['movedToRoot'] ?? null);
        $this->assertStringEndsWith("admin/api/assets/files/{$file->ID}", $body['links']['self'] ?? '');
        $this->assertSame(200, $this->apiGet("assets/files/{$file->ID}")->getStatusCode());
    }

    public function testOtherPathsBelowArchiveAreNotFound(): void
    {
        $this->actAs('admin');
        $page = $this->archivePage('Not Served');
        $this->assertApiError($this->apiGet("versioned/archive/{$page->ID}"), 404, 'not_found');
        $response = $this->apiPost('versioned/archive:delete', ['resource' => 'cms/pages', 'id' => $page->ID]);
        $this->assertApiError($response, 404, 'not_found');
        $this->assertTrue($this->isArchived(SiteTree::class, $page->ID));
    }

    public function testChangeSetsResourceStillAnswers(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('versioned/change-sets');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayHasKey('items', $this->decode($response));
    }

    private function archivePage(string $title): Page
    {
        $page = Page::create(['Title' => $title]);
        $page->write();
        $page->doArchive();
        return $page;
    }

    private function archiveFile(string $title, string $name): File
    {
        $file = File::create();
        $file->Title = $title;
        $file->setFromString('archive text', $name);
        $file->write();
        $file->doArchive();
        return $file;
    }

    private function isArchived(string $class, int|string $id): bool
    {
        return Versioned::get_latest_version($class, $id)->isArchived() === true;
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
