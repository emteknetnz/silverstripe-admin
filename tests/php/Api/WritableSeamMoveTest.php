<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\WritableSeamMoveTest\SeamNote;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Member;

class WritableSeamMoveTest extends ApiTestCase
{
    protected static $extra_dataobjects = [SeamNote::class];

    private int $noteID = 0;

    private array $pageIDs = [];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->merge(ResourceRegistry::class, 'served_classes', [
            ['class' => SeamNote::class, 'module' => 'seam-test', 'name' => 'seam-notes'],
        ]);
        $note = SeamNote::create(['Title' => 'Old', 'Secret' => 'Old secret']);
        $note->write();
        $this->noteID = $note->ID;
        $this->pageIDs['parent'] = $this->createPage('Move Parent');
        $this->pageIDs['child'] = $this->createPage('Move Child', $this->pageIDs['parent']);
        $this->pageIDs['grandchild'] = $this->createPage('Move Grandchild', $this->pageIDs['child']);
        $this->pageIDs['rootOne'] = $this->createPage('Move Root One');
        $this->pageIDs['rootTwo'] = $this->createPage('Move Root Two');
        $this->pageIDs['hidden'] = $this->createPage('Move Hidden', 0, ['CanViewType' => 'OnlyTheseUsers']);
        Page::get()->byID($this->pageIDs['parent'])->publishRecursive();
        Page::get()->byID($this->pageIDs['child'])->publishRecursive();
    }

    public function testDefaultSeamReturnsWritableContentFields(): void
    {
        $this->actAs('editor');
        $editor = Member::get()->filter('Email', 'editor@example.com')->first();
        $keys = Page::get()->byID($this->pageIDs['child'])->getApiWritableFields($editor);
        $this->assertIsArray($keys);
        $this->assertContains('Title', $keys);
        $this->assertContains('Content', $keys);
        $this->assertNotContains('ID', $keys);
        $this->assertNotContains('SecurityID', $keys);
        $this->assertNotContains('ShowInMenus', $keys);
    }

    public function testModelSeamWinsOverItsForm(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("seam-test/seam-notes/{$this->noteID}", ['Secret' => 'Leaked']);
        $this->assertApiError($response, 422, 'field_not_writable', 'Secret');
        $row = $this->readNote();
        $this->assertSame('Old', $row['Title']);
        $this->assertSame('Old secret', $row['Secret']);
    }

    public function testModelAcceptsKeyOfItsSeam(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("seam-test/seam-notes/{$this->noteID}", ['Title' => 'New']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('New', $body['Title'] ?? null);
        $row = $this->readNote();
        $this->assertSame('New', $row['Title']);
        $this->assertSame('Old secret', $row['Secret']);
    }

    public static function provideSortOrParentIDNotOfferedByFormIsRefused(): array
    {
        return [
            'content Sort' => [
                'query' => '',
                'key' => 'Sort',
                'value' => 1,
            ],
            'content ParentID' => [
                'query' => '',
                'key' => 'ParentID',
                'value' => 0,
            ],
            'settings Sort' => [
                'query' => '?variant=settings',
                'key' => 'Sort',
                'value' => 1,
            ],
        ];
    }

    #[DataProvider('provideSortOrParentIDNotOfferedByFormIsRefused')]
    public function testSortOrParentIDNotOfferedByFormIsRefused(string $query, string $key, int $value): void
    {
        $this->actAs('editor');
        $sortBefore = $this->readRow('SiteTree', $this->pageIDs['child'])['Sort'];
        $response = $this->apiPatch("cms/pages/{$this->pageIDs['child']}" . $query, [$key => $value]);
        $this->assertApiError($response, 422, 'field_not_writable', $key);
        $this->assertDraftUnchanged();
        $this->assertSame($sortBefore, $this->readRow('SiteTree', $this->pageIDs['child'])['Sort']);
    }

    public function testSettingsPatchOfParentIDIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->pageIDs['child']}?variant=settings", ['ParentID' => 0]);
        $this->assertApiError($response, 422, 'field_not_writable', 'ParentID');
        $this->assertDraftUnchanged();
        $this->assertSame((string) $this->pageIDs['parent'], (string) $this->readRow('SiteTree_Live', $this->pageIDs['child'])['ParentID']);
    }

    public function testEditorMovesChildToRoot(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->pageIDs['child']}:move", ['ParentID' => 0]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->pageIDs['child'], $body['ID'] ?? null);
        $draft = $this->readRow('SiteTree', $this->pageIDs['child']);
        $this->assertSame(0, (int) $draft['ParentID']);
        $this->assertSame((string) $this->pageIDs['parent'], (string) $this->readRow('SiteTree_Live', $this->pageIDs['child'])['ParentID']);
        $siblingSorts = DB::prepared_query(
            'SELECT "Sort" FROM "SiteTree" WHERE "ParentID" = 0 AND "ID" <> ?',
            [$this->pageIDs['child']]
        )->column();
        $this->assertNotEmpty($siblingSorts);
        $this->assertGreaterThan(max(array_map('intval', $siblingSorts)), (int) $draft['Sort']);
    }

    public static function provideMoveBelowItselfOrItsChildIsInvalid(): array
    {
        return [
            'itself' => [
                'target' => 'child',
            ],
            'its child' => [
                'target' => 'grandchild',
            ],
        ];
    }

    #[DataProvider('provideMoveBelowItselfOrItsChildIsInvalid')]
    public function testMoveBelowItselfOrItsChildIsInvalid(string $target): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->pageIDs['child']}:move", ['ParentID' => $this->pageIDs[$target]]);
        $this->assertApiError($response, 422, 'invalid_parent');
        $this->assertDraftUnchanged();
    }

    public function testMissingAndHiddenParentGiveTheSameError(): void
    {
        $this->actAs('editor');
        $missingID = (int) DB::query('SELECT MAX("ID") FROM "SiteTree"')->value() + 1000;
        $missing = $this->apiPost("cms/pages/{$this->pageIDs['child']}:move", ['ParentID' => $missingID]);
        $this->assertApiError($missing, 422, 'validation_failed', 'ParentID');
        $hidden = $this->apiPost("cms/pages/{$this->pageIDs['child']}:move", ['ParentID' => $this->pageIDs['hidden']]);
        $this->assertApiError($hidden, 422, 'validation_failed', 'ParentID');
        $missingMessage = $this->decode($missing)['errors'][0]['value'] ?? '';
        $hiddenMessage = $this->decode($hidden)['errors'][0]['value'] ?? '';
        $this->assertNotSame('', $missingMessage);
        $this->assertSame($missingMessage, $hiddenMessage);
        $this->assertDraftUnchanged();
    }

    public function testViewerCannotMove(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPost("cms/pages/{$this->pageIDs['child']}:move", ['ParentID' => 0]);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertDraftUnchanged();
    }

    public function testMoveWithSortOnePutsPageFirstAndRenumbers(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->pageIDs['child']}:move", ['ParentID' => 0, 'Sort' => 1]);
        $this->assertSame(200, $response->getStatusCode());
        $rows = DB::query('SELECT "ID", "Sort" FROM "SiteTree" WHERE "ParentID" = 0 ORDER BY "Sort", "ID"')->map();
        $this->assertSame($this->pageIDs['child'], (int) array_key_first($rows));
        $this->assertSame(range(1, count($rows)), array_map('intval', array_values($rows)));
        $this->assertSame(0, (int) $this->readRow('SiteTree', $this->pageIDs['child'])['ParentID']);
    }

    public function testUnknownKeyInMoveBodyIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->pageIDs['child']}:move", ['ParentID' => 0, 'Title' => 'Renamed']);
        $this->assertApiError($response, 422, 'field_not_writable', 'Title');
        $this->assertDraftUnchanged();
    }

    private function createPage(string $title, int $parentID = 0, array $extra = []): int
    {
        $page = Page::create([
            'Title' => $title,
            'URLSegment' => 'move-' . strtolower(str_replace(' ', '-', $title)),
            'ParentID' => $parentID,
        ] + $extra);
        $page->write();
        return $page->ID;
    }

    private function assertDraftUnchanged(): void
    {
        $draft = $this->readRow('SiteTree', $this->pageIDs['child']);
        $this->assertSame((string) $this->pageIDs['parent'], (string) $draft['ParentID']);
        $this->assertSame('Move Child', $draft['Title']);
    }

    private function readRow(string $table, int $id): array
    {
        return DB::prepared_query('SELECT "ParentID", "Sort", "Title" FROM "' . $table . '" WHERE "ID" = ?', [$id])->record();
    }

    private function readNote(): array
    {
        return DB::prepared_query('SELECT "Title", "Secret" FROM "WritableSeamMoveTest_SeamNote" WHERE "ID" = ?', [$this->noteID])->record();
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
