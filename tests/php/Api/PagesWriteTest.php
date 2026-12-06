<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Api\PagesWriteTest\ThrowingWriteExtension;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\DB;
use Throwable;

class PagesWriteTest extends ApiTestCase
{
    protected static $required_extensions = [
        SiteTree::class => [ThrowingWriteExtension::class],
    ];

    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        ThrowingWriteExtension::$calls = 0;
        $page = Page::create([
            'Title' => 'Old Title',
            'URLSegment' => 'write-test-page',
            'Content' => '<p>Old</p>',
        ]);
        $page->write();
        $page->publishRecursive();
        $this->pageID = $page->ID;
    }

    public function testEditorPatchChangesDraftAndNotLive(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['Title' => 'New']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
        $this->assertSame($this->pageID, $body['ID']);
        $this->assertSame('New', $body['Title']);
        $draft = $this->readRow('SiteTree', $this->pageID);
        $this->assertSame('New', $draft['Title']);
        $this->assertSame('<p>Old</p>', $draft['Content']);
        $this->assertSame('Old Title', $this->readRow('SiteTree_Live', $this->pageID)['Title']);
    }

    public function testViewerPatchIsForbidden(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['Title' => 'New']);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertDraftUnchanged();
    }

    public function testPatchWithoutTokenIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['Title' => 'New'], false);
        $this->assertApiError($response, 403, 'invalid_csrf_token');
        $this->assertDraftUnchanged();
    }

    public function testPatchWithWrongTokenIsRefused(): void
    {
        $this->actAs('editor');
        $this->apiGet('');
        $headers = ['Content-Type' => 'application/json', 'Accept' => 'application/json', 'X-SecurityID' => 'not-the-token'];
        $response = $this->mainSession->sendRequest('PATCH', "admin/api/cms/pages/{$this->pageID}", [], $headers, null, json_encode(['Title' => 'New']));
        $this->assertApiError($response, 403, 'invalid_csrf_token');
        $this->assertDraftUnchanged();
    }

    public static function provideUnwritableKeyIsRefused(): array
    {
        return [
            'unknown key' => [
                'key' => 'Nope',
                'value' => 'x',
            ],
            'CSRF token field' => [
                'key' => 'SecurityID',
                'value' => 'x',
            ],
            'ID' => [
                'key' => 'ID',
                'value' => 999,
            ],
        ];
    }

    #[DataProvider('provideUnwritableKeyIsRefused')]
    public function testUnwritableKeyIsRefused(string $key, string|int $value): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['Title' => 'New', $key => $value]);
        $this->assertApiError($response, 422, 'field_not_writable', $key);
        $this->assertDraftUnchanged();
    }

    public function testJsonArrayBodyIsInvalidJson(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->pageID}", []);
        $this->assertApiError($response, 400, 'invalid_json');
        $this->assertDraftUnchanged();
    }

    public function testSettingsPatchStoresShowInMenus(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->pageID}?variant=settings", ['ShowInMenus' => false]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertFalse($body['ShowInMenus']);
        $this->assertArrayNotHasKey('Title', $body);
        $draft = $this->readRow('SiteTree', $this->pageID);
        $this->assertSame(0, (int) $draft['ShowInMenus']);
        $this->assertSame('Old Title', $draft['Title']);
        $this->assertSame(1, (int) $this->readRow('SiteTree_Live', $this->pageID)['ShowInMenus']);
    }

    public static function provideKeyOfOtherVariantIsRefused(): array
    {
        return [
            'settings key in content PATCH' => [
                'query' => '',
                'key' => 'ShowInMenus',
                'value' => false,
            ],
            'content key in settings PATCH' => [
                'query' => '?variant=settings',
                'key' => 'Title',
                'value' => 'New',
            ],
        ];
    }

    #[DataProvider('provideKeyOfOtherVariantIsRefused')]
    public function testKeyOfOtherVariantIsRefused(string $query, string $key, string|bool $value): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->pageID}" . $query, [$key => $value]);
        $this->assertApiError($response, 422, 'field_not_writable', $key);
        $this->assertDraftUnchanged();
    }

    public function testErrorThrownInOnBeforeWriteRollsBackTheWrite(): void
    {
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        try {
            $this->apiPatch("cms/pages/{$this->pageID}", ['Title' => 'Throw']);
        } catch (Throwable) {
            // The spec does not fix whether the failure is rethrown or answered with a 5xx response
        }
        $this->assertSame(1, ThrowingWriteExtension::$calls);
        $draft = $this->readRow('SiteTree', $this->pageID);
        $this->assertEmpty($draft['MenuTitle']);
        $this->assertSame('Old Title', $draft['Title']);
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    private function assertDraftUnchanged(): void
    {
        $draft = $this->readRow('SiteTree', $this->pageID);
        $this->assertSame('Old Title', $draft['Title']);
        $this->assertSame(1, (int) $draft['ShowInMenus']);
        $this->assertEmpty($draft['MenuTitle']);
    }

    private function readRow(string $table, int $id): array
    {
        return DB::prepared_query('SELECT * FROM "' . $table . '" WHERE "ID" = ?', [$id])->record();
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode($response->getBody(), true);
    }
}
