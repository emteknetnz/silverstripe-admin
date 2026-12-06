<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\Assets\Image;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\DB;

class FilesApiTest extends ApiTestCase
{
    private int $folderID = 0;

    private array $imageIDs = [];

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate('FilesApiTest');
        $folder = Folder::find_or_make('BreadthFolder');
        $this->folderID = $folder->ID;
        foreach ([1, 2] as $number) {
            $image = Image::create();
            $image->ParentID = $folder->ID;
            $image->Title = "Breadth Image $number";
            $image->setFromLocalFile(
                BASE_PATH . '/vendor/silverstripe/assets/tests/php/ImageTest/test-image.png',
                "BreadthFolder/breadth-image-$number.png"
            );
            $image->write();
            $this->imageIDs[] = $image->ID;
        }
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    public function testTopLevelListHoldsFolder(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('assets/files', ['filter' => ['ParentID' => 0]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $items = array_column($body['items'] ?? [], null, 'ID');
        $this->assertArrayHasKey($this->folderID, $items);
        foreach ($this->imageIDs as $imageID) {
            $this->assertArrayNotHasKey($imageID, $items);
        }
        $this->assertSame(Folder::class, $items[$this->folderID]['meta']['className'] ?? null);
        $this->assertStringContainsString('private', $response->getHeader('Cache-Control') ?? '');
    }

    public function testFolderListHoldsImagesWithThumbnails(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('assets/files', ['filter' => ['ParentID' => $this->folderID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(2, $body['total'] ?? null);
        $ids = array_column($body['items'] ?? [], 'ID');
        sort($ids);
        $this->assertSame($this->imageIDs, $ids);
        foreach ($body['items'] as $item) {
            $this->assertSame(Image::class, $item['meta']['className'] ?? null);
            $thumbnail = $item['meta']['thumbnail'] ?? null;
            $this->assertIsString($thumbnail);
            $this->assertNotSame('', $thumbnail);
            $this->assertStringContainsString('FillWzM1MiwyNjRd', $thumbnail);
        }
    }

    public function testFileEditorSchemaHasParentID(): void
    {
        $imageID = $this->imageIDs[0];
        $this->actAs('admin');
        $response = $this->apiGet("assets/files/$imageID/schema", ['variant' => 'file-editor'], ['X-Formschema-Request' => 'schema,state']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $this->findFields($body['schema']['fields'] ?? [], 'ParentID'));
        $this->assertCount(1, $this->findFields($body['schema']['fields'] ?? [], 'Title'));
        $this->assertStringEndsWith("/admin/api/assets/files/$imageID", $body['schema']['action'] ?? '');
    }

    public function testDefaultSchemaLacksParentID(): void
    {
        $imageID = $this->imageIDs[0];
        $this->actAs('admin');
        $response = $this->apiGet("assets/files/$imageID/schema", [], ['X-Formschema-Request' => 'schema,state']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $this->findFields($body['schema']['fields'] ?? [], 'Title'));
        $this->assertCount(0, $this->findFields($body['schema']['fields'] ?? [], 'ParentID'));
    }

    public function testRecordReadWithVariantHasFactoryKeys(): void
    {
        $imageID = $this->imageIDs[0];
        $this->actAs('admin');
        $response = $this->apiGet("assets/files/$imageID", ['variant' => 'file-editor']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($imageID, $body['ID'] ?? null);
        $this->assertSame('Breadth Image 1', $body['Title'] ?? null);
        $this->assertSame($this->folderID, $body['ParentID'] ?? null);
        $this->assertSame(Image::class, $body['meta']['className'] ?? null);
        $this->assertStringEndsWith("/admin/api/assets/files/$imageID?variant=file-editor", $body['links']['self'] ?? '');
    }

    public function testAdminPatchWithVariantStoresTitle(): void
    {
        $imageID = $this->imageIDs[0];
        $this->actAs('admin');
        $response = $this->apiPatch("assets/files/$imageID?variant=file-editor", ['Title' => 'Renamed']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Renamed', $body['Title'] ?? null);
        $row = $this->readRow($imageID);
        $this->assertSame('Renamed', $row['Title']);
        $this->assertSame((string) $this->folderID, (string) $row['ParentID']);
    }

    public function testFileEditorPatchOfParentIDIsRefused(): void
    {
        $imageID = $this->imageIDs[0];
        $this->actAs('admin');
        $response = $this->apiPatch("assets/files/$imageID?variant=file-editor", ['ParentID' => 0]);
        $this->assertApiError($response, 422, 'field_not_writable', 'ParentID');
        $this->assertSame((string) $this->folderID, (string) $this->readRow($imageID)['ParentID']);
    }

    public function testViewerGetIsNotFound(): void
    {
        $imageID = $this->imageIDs[0];
        $this->actAs('viewer');
        $response = $this->apiGet("assets/files/$imageID", ['variant' => 'file-editor']);
        $this->assertApiError($response, 404, 'not_found');
        $this->assertStringNotContainsString('Breadth Image 1', $response->getBody());
    }

    public function testViewerPatchIsNotFoundAndChangesNothing(): void
    {
        $imageID = $this->imageIDs[0];
        $this->actAs('viewer');
        $response = $this->apiPatch("assets/files/$imageID?variant=file-editor", ['Title' => 'Hacked']);
        $this->assertApiError($response, 404, 'not_found');
        $this->assertSame('Breadth Image 1', $this->readRow($imageID)['Title']);
    }

    public function testUsageListsPageReferencingImage(): void
    {
        $imageID = $this->imageIDs[0];
        $page = $this->createPage('Uses Image', $imageID);
        $this->actAs('admin');
        $response = $this->apiGet("assets/files/$imageID/usage");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(1, $body['total'] ?? null);
        $this->assertCount(1, $body['items'] ?? []);
        $item = $body['items'][0] ?? [];
        $this->assertSame($page->ID, $item['ID'] ?? null);
        $this->assertSame('Page', $item['className'] ?? null);
        $this->assertSame('Uses Image', $item['title'] ?? null);
        $this->assertStringEndsWith("/admin/api/cms/pages/{$page->ID}", $item['links']['self'] ?? '');
    }

    public function testUsageLeavesOutPageUserCannotView(): void
    {
        $imageID = $this->imageIDs[0];
        $page = $this->createPage('Uses Image', $imageID);
        $this->createPage('Secret Uses Image', $imageID, ['CanViewType' => 'OnlyTheseUsers']);
        $this->actAs('editor');
        $response = $this->apiGet("assets/files/$imageID/usage");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([$page->ID], array_column($body['items'] ?? [], 'ID'));
        $this->assertSame(1, $body['total'] ?? null);
        $this->assertStringNotContainsString('Secret Uses Image', $response->getBody());
    }

    public function testUsageOfUnknownFileIsNotFound(): void
    {
        $missing = (int) File::get()->max('ID') + 1000;
        $this->actAs('admin');
        $response = $this->apiGet("assets/files/$missing/usage");
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testFilesMenuSectionNamesFilesResource(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('admin/menu');
        $this->assertSame(200, $response->getStatusCode());
        $item = $this->menuItems($response)['SilverStripe-AssetAdmin-Controller-AssetAdmin'] ?? [];
        $this->assertSame('component', $item['type'] ?? null);
        $this->assertSame(['assets/files'], array_column($item['resources'] ?? [], 'name'));
    }

    public function testUsageIsNotARouteOfOtherResources(): void
    {
        $page = Page::create(['Title' => 'Usage Guard']);
        $page->write();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$page->ID}/usage");
        $this->assertApiError($response, 404, 'not_found');
    }

    private function createPage(string $title, int $imageID, array $extra = []): Page
    {
        $page = Page::create(['Title' => $title, 'Content' => "<p>[image id=$imageID]</p>"] + $extra);
        $page->write();
        return $page;
    }

    private function readRow(int $id): array
    {
        return DB::prepared_query('SELECT "Title", "ParentID" FROM "File" WHERE "ID" = ?', [$id])->record();
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }

    private function findFields(array $fields, string $name): array
    {
        $found = [];
        foreach ($fields as $field) {
            if (($field['name'] ?? null) === $name) {
                $found[] = $field;
            }
            $found = array_merge($found, $this->findFields($field['children'] ?? [], $name));
        }
        return $found;
    }

    private function menuItems(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        $this->assertIsArray($body['items'] ?? null);
        $this->assertTrue(array_is_list($body['items']));
        return array_column($body['items'], null, 'code');
    }
}
