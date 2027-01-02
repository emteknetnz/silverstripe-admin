<?php

namespace SilverStripe\Admin\Tests\Contract;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\AssetAdmin\Tests\Api\EmbedFormsTest\CountingEmbed;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\Assets\Image;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\SecurityToken;
use SilverStripe\View\Embed\Embeddable;

class FilesFixturesTest extends ApiTestCase
{
    protected $usesDatabase = true;

    private Folder $documents;

    private Folder $reports;

    private File $priceList;

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(static::class);
        DBDatetime::set_mock_now('2000-01-01 00:00:00');
        $this->excludeTestOnlySubclasses(File::class);
        $this->documents = Folder::find_or_make('Documents');
        $this->reports = Folder::find_or_make('Documents/Reports 2026');
        $file = File::create(['ParentID' => $this->reports->ID, 'Title' => 'Price list']);
        $file->setFromString('Some notes', $this->reports->getFilename() . 'price-list.txt');
        $file->write();
        $this->priceList = $file;
        $this->actAs('administrator');
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    private function read(int|string $id, string $schema, string $fixture, int $status = 200): array
    {
        $url = "admin/api/assets/files/$id?variant=file-editor";
        $response = $this->apiRequest('GET', $url, $schema, fixture: $fixture);
        $this->assertStatus($status, $response);
        return json_decode((string) $response->getBody(), true);
    }

    public function testFolderRecord(): void
    {
        $meta = $this->read($this->reports->ID, 'record', 'files-folder')['meta'];
        $this->assertSame(Folder::class, $meta['className']);
        $this->assertSame([['ID' => $this->documents->ID, 'Title' => $this->documents->Title]], $meta['ancestors']);
        $this->assertSame(['hasRestrictedAccess' => false, 'isTrackedFormUpload' => false], $meta['file']);
    }

    public function testFileRecord(): void
    {
        $meta = $this->read($this->priceList->ID, 'record', 'files-file')['meta'];
        $this->assertSame('Price list', $meta['title']);
        $this->assertSame('draft', $meta['status']);
        $this->assertSame('txt', $meta['file']['extension']);
        $this->assertSame(10, $meta['file']['size']);
    }

    public function testFileNotFound(): void
    {
        $errors = $this->read(999999, 'error', 'files-not-found', 404)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('not_found', $errors[0]['code']);
        $this->assertSame('The resource does not exist.', $errors[0]['value']);
    }

    public function testFolderList(): void
    {
        Folder::find_or_make('Documents/Reports 2026/Drafts');
        $lost = File::create(['ParentID' => $this->reports->ID, 'Title' => 'Lost']);
        $lost->setFromString('Lost notes', $this->reports->getFilename() . 'lost.txt');
        $lost->write();
        unlink(TestAssetStore::getLocalPath($lost));
        $url = "admin/api/assets/files?filter[ParentID]={$this->reports->ID}&limit=50&offset=0&sort=Title";
        $response = $this->apiRequest('GET', $url, 'paged-list', fixture: 'files-list');
        $this->assertStatus(200, $response);
        $body = json_decode((string) $response->getBody(), true);
        $this->assertSame(3, $body['total']);
        $metas = array_column($body['items'], 'meta');
        $this->assertSame(['Drafts', 'Lost', 'Price list'], array_column($metas, 'title'));
        [$drafts, $lostMeta, $priceList] = $metas;
        $this->assertSame(Folder::class, $drafts['className']);
        $this->assertSame(['hasRestrictedAccess' => false, 'isTrackedFormUpload' => false], $drafts['file']);
        $this->assertNull($lostMeta['file']['url']);
        $this->assertNull($lostMeta['file']['size']);
        $this->assertSame(10, $priceList['file']['size']);
    }

    public function testPublishedFileAnswers(): void
    {
        $file = $this->createTextFile('price-list-published.txt');
        $file->publishSingle();
        $content = "<p><a href=\"[file_link,id={$file->ID}]\">notes</a></p>";
        $page = Page::create(['Title' => 'Linking', 'Content' => $content]);
        $page->write();
        $page->publishSingle();
        $this->actAs('administrator');
        $meta = $this->read($file->ID, 'record', 'files-file-published')['meta'];
        $this->assertSame('published', $meta['status']);
        $this->assertIsInt($meta['versioned']['liveVersion']);
        $this->assertSame(['unpublish' => 'File "Price list" is used in 1 place.'], $meta['confirm']);
    }

    public function testUsageAnswer(): void
    {
        $file = $this->createTextFile('price-list-published.txt');
        $file->publishSingle();
        $content = "<p><a href=\"[file_link,id={$file->ID}]\">notes</a></p>";
        $page = Page::create(['Title' => 'Linking', 'Content' => $content]);
        $page->write();
        $page->publishSingle();
        $this->actAs('administrator');
        $url = "admin/api/assets/files/{$file->ID}/usage";
        $response = $this->apiRequest('GET', $url, 'usage-list', fixture: 'files-file');
        $this->assertStatus(200, $response);
        $body = json_decode((string) $response->getBody(), true);
        $this->assertSame(1, $body['total']);
        $this->assertSame(['Linking'], array_column($body['items'], 'title'));
        $this->assertSame(Page::class, $body['items'][0]['className']);
        $this->assertIsString($body['items'][0]['links']['edit']);
        $this->assertNotSame('', $body['items'][0]['links']['edit']);
    }

    public function testImageAnswers(): void
    {
        $image = Image::create(['ParentID' => $this->reports->ID, 'Title' => 'Leaflet cover']);
        $image->setFromLocalFile(
            __DIR__ . '/../../../../asset-admin/tests/php/Forms/fixtures/testimage.png',
            $this->reports->getFilename() . 'leaflet-cover.png'
        );
        $image->write();
        $meta = $this->read($image->ID, 'record', 'files-image')['meta'];
        $this->assertSame(Image::class, $meta['className']);
        $this->assertIsInt($meta['file']['width']);
        $this->assertIsInt($meta['file']['height']);
        $this->assertHasFileFields($this->readSchema($image->ID, 'files-image'));
    }

    public function testMissingFileAnswers(): void
    {
        $file = $this->createTextFile('price-list-missing.txt');
        unlink(TestAssetStore::getLocalPath($file));
        $record = $this->read($file->ID, 'record', 'files-file-missing');
        $this->assertNull($record['meta']['file']['url']);
        $this->assertNull($record['meta']['file']['size']);
        $this->assertSame('', $record['Content']);
        $this->assertTrue($record['meta']['can']['edit']);
        $this->assertHasFileFields($this->readSchema($file->ID, 'files-file-missing'));
    }

    public function testReadOnlyFileAnswers(): void
    {
        $this->actAs('viewer');
        $meta = $this->read($this->priceList->ID, 'record', 'files-file-readonly')['meta'];
        $this->assertFalse($meta['can']['edit']);
        $this->assertFalse($meta['can']['publish']);
        $this->assertFalse($meta['can']['unpublish']);
        $this->assertFalse($meta['can']['archive']);
        $this->assertNotNull($meta['file']['url']);
        $fields = $this->readSchema($this->priceList->ID, 'files-file-readonly');
        $this->assertTrue($fields['Title']['readOnly']);
    }

    public function testFileSchema(): void
    {
        $this->assertHasFileFields($this->readSchema($this->priceList->ID, 'files-file'));
    }

    public function testFolderSchema(): void
    {
        $names = array_keys($this->readSchema($this->reports->ID, 'files-folder'));
        $this->assertContains('Name', $names);
        $this->assertContains('ParentID', $names);
        $this->assertNotContains('Title', $names);
        $this->assertNotContains('Content', $names);
    }

    public static function provideNewFolderSchema(): array
    {
        return [
            'below a folder' => [
                'isInFolder' => true,
                'fixture' => 'files-folder-new',
            ],
            'at the top level' => [
                'isInFolder' => false,
                'fixture' => 'files-folder-new-root',
            ],
        ];
    }

    #[DataProvider('provideNewFolderSchema')]
    public function testNewFolderSchema(bool $isInFolder, string $fixture): void
    {
        $url = 'admin/api/assets/files/new/schema?variant=file-editor&context[class]=' . rawurlencode(Folder::class);
        $url .= $isInFolder ? "&context[parent]={$this->reports->ID}" : '';
        $response = $this->apiRequest('GET', $url, 'form-schema', fixture: $fixture);
        $this->assertStatus(200, $response);
        $fields = $this->fieldsByName(json_decode((string) $response->getBody(), true)['schema']['fields']);
        $this->assertSame('Folder name', $fields['Name']['title']);
        $this->assertFalse($fields['Name']['readOnly']);
        $this->assertTrue($fields['ParentID']['readOnly']);
        $this->assertArrayNotHasKey('operation', $fields['ParentID']['data']['picker']);
        $this->assertSame('New Folder', $fields['TitleHeader']['title']);
        $this->assertArrayNotHasKey('Title', $fields);
        $this->assertArrayNotHasKey('ID', $fields);
        $selected = array_column($fields['ParentID']['data']['picker']['selected'], 'ID');
        $this->assertSame($isInFolder ? [$this->reports->ID] : [], $selected);
    }

    public function testFolderTypes(): void
    {
        $url = "admin/api/assets/files/{$this->reports->ID}/types";
        $response = $this->apiRequest('GET', $url, 'type-list', fixture: 'files-folder');
        $this->assertStatus(200, $response);
        $classNames = array_column(json_decode((string) $response->getBody(), true)['items'], 'className');
        sort($classNames);
        $this->assertSame([File::class, Folder::class, Image::class], $classNames);
    }

    public static function provideInsertFormIsRecorded(): array
    {
        return [
            'editor-file-link' => [
                'form' => 'editor-file-link',
                'context' => '',
                'fields' => ['Description', 'TargetBlank'],
                'fixture' => 'editor-file-link',
            ],
            'editor-file-link-text' => [
                'form' => 'editor-file-link',
                'context' => '&context[requireLinkText]=1',
                'fields' => ['Text', 'Description', 'TargetBlank'],
                'fixture' => 'editor-file-link-text',
            ],
            'editor-image' => [
                'form' => 'editor-image',
                'context' => '',
                'fields' => ['Alignment', 'Dimensions', 'Loading', 'Caption', 'AltText', 'TitleTooltip'],
                'fixture' => 'editor-image',
            ],
        ];
    }

    #[DataProvider('provideInsertFormIsRecorded')]
    public function testInsertFormIsRecorded(string $form, string $context, array $fields, string $fixture): void
    {
        $file = $form === 'editor-image' ? $this->createCoverImage() : $this->priceList;
        $url = "admin/api/admin/forms/$form/schema?context[fileID]={$file->ID}$context";
        $response = $this->apiRequest('GET', $url, 'form-schema', fixture: $fixture);
        $this->assertStatus(200, $response);
        $body = json_decode((string) $response->getBody(), true);
        $this->assertSame("ApiForm_forms_$form", $body['schema']['name']);
        $this->assertSame($fields, array_column($body['schema']['fields'], 'name'));
        if ($form === 'editor-image') {
            $data = array_column($body['state']['fields'], null, 'name')['Dimensions']['data'];
            $this->assertSame(1200, $data['originalWidth']);
            $this->assertSame(800, $data['originalHeight']);
            $this->assertSame(600, $data['defaultWidth']);
        }
    }

    public function testEmbedFormsAreRecorded(): void
    {
        CountingEmbed::reset();
        Injector::inst()->load([Embeddable::class => ['class' => CountingEmbed::class]]);
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $headers = ['X-SecurityID' => 'jig-token'];
        $address = 'https://video.example.com/watch?v=1&t=2';
        $context = [
            'url' => $address,
            'thumbnail' => 'https://media.example.com/poster.png',
            'name' => 'A "video" & more',
            'width' => '480',
            'height' => '270',
        ];
        $base = 'admin/api/admin/forms/';
        $query = '?' . http_build_query(['context' => $context]);
        $response = $this->apiRequest('GET', $base . 'editor-embed-url/schema', 'form-schema', fixture: 'editor-embed-url');
        $this->assertStatus(200, $response);
        $this->assertSame(['Url'], array_column(json_decode((string) $response->getBody(), true)['schema']['fields'], 'name'));
        $response = $this->apiRequest('GET', $base . "editor-embed/schema$query", 'form-schema', fixture: 'editor-embed');
        $this->assertStatus(200, $response);
        $this->assertSame(
            ['UrlPreview', 'CaptionText', 'Placement', 'Dimensions'],
            array_column(json_decode((string) $response->getBody(), true)['schema']['fields'], 'name')
        );
        $url = $base . 'editor-embed-url:validate';
        $response = $this->apiRequest('POST', $url, 'form-values', ['Url' => $address], $headers, 'editor-embed-url');
        $this->assertStatus(200, $response);
        $this->assertSame(
            ['url', 'thumbnail', 'width', 'height', 'name'],
            array_keys(json_decode((string) $response->getBody(), true)['attributes'])
        );
        $url = $base . "editor-embed:validate$query";
        $body = ['CaptionText' => 'A caption', 'Placement' => 'center'];
        $response = $this->apiRequest('POST', $url, 'form-values', $body, $headers, 'editor-embed');
        $this->assertStatus(200, $response);
        $this->assertSame(
            ['url', 'thumbnail', 'class', 'width', 'height', 'caption'],
            array_keys(json_decode((string) $response->getBody(), true)['attributes'])
        );
    }

    private function createCoverImage(): Image
    {
        $canvas = imagecreatetruecolor(1200, 800);
        ob_start();
        imagepng($canvas);
        $bytes = ob_get_clean();
        $image = Image::create(['ParentID' => $this->reports->ID, 'Title' => 'Leaflet cover']);
        $image->setFromString($bytes, $this->reports->getFilename() . 'leaflet-cover.png');
        $image->write();
        return $image;
    }

    private function createTextFile(string $name): File
    {
        $file = File::create(['ParentID' => $this->reports->ID, 'Title' => 'Price list']);
        $file->setFromString('Some notes', $this->reports->getFilename() . $name);
        $file->write();
        return $file;
    }

    /**
     * The fields of the form of a record, by name
     */
    private function readSchema(int $id, string $fixture): array
    {
        $url = "admin/api/assets/files/$id/schema?variant=file-editor";
        $response = $this->apiRequest('GET', $url, 'form-schema', fixture: $fixture);
        $this->assertStatus(200, $response);
        return $this->fieldsByName(json_decode((string) $response->getBody(), true)['schema']['fields']);
    }

    private function fieldsByName(array $fields): array
    {
        $byName = [];
        foreach ($fields as $field) {
            $byName[$field['name']] = $field;
            $byName += $this->fieldsByName($field['children'] ?? []);
        }
        return $byName;
    }

    private function assertHasFileFields(array $fields): void
    {
        $this->assertSame([], array_diff(['Title', 'Name', 'ParentID', 'Content'], array_keys($fields)));
    }
}
