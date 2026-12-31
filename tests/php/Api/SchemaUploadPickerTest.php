<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Fields\ApiUploadPicker;
use SilverStripe\Admin\Api\Fields\UnsupportedField;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\Api\SchemaUploadPickerTest\UploadGalleryRecord;
use SilverStripe\Admin\Tests\Api\SchemaUploadPickerTest\UploadPickerRecord;
use SilverStripe\Admin\Tests\Api\SchemaUploadPickerTest\UploadTabRecord;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\AssetAdmin\Forms\UploadField;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\Assets\Image;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\SecurityToken;

class SchemaUploadPickerTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        UploadPickerRecord::class,
        UploadGalleryRecord::class,
        UploadTabRecord::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(static::class);
        $served = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        Config::modify()->set(ResourceRegistry::class, 'served_classes', array_merge($served, [
            ['class' => UploadPickerRecord::class, 'module' => 'upload-test', 'name' => 'records'],
            ['class' => UploadGalleryRecord::class, 'module' => 'upload-test', 'name' => 'galleries'],
            ['class' => UploadTabRecord::class, 'module' => 'upload-test', 'name' => 'tab-records'],
        ]));
        $this->excludeTestOnlySubclasses(File::class);
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    private function createImage(string $folderName, string $name, string $title, array $folderExtra = []): Image
    {
        $folder = Folder::find_or_make($folderName);
        if ($folderExtra) {
            $folder->update($folderExtra);
            $folder->write();
        }
        $image = Image::create(['ParentID' => $folder->ID, 'Title' => $title]);
        $image->setFromLocalFile(
            dirname(__DIR__, 5) . '/silverstripe/asset-admin/tests/php/Forms/fixtures/testimage.png',
            $folderName . '/' . $name
        );
        $image->write();
        return $image;
    }

    private function createOpenImage(): Image
    {
        return $this->createImage('Upload open', 'photo.png', 'Upload image');
    }

    private function createRecord(int $imageID, string $title = 'Record'): UploadPickerRecord
    {
        $record = UploadPickerRecord::create(['Title' => $title, 'ImageID' => $imageID]);
        $record->write();
        return $record;
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function readSchema(string $url): array
    {
        $response = $this->apiGet($url, 'form-schema');
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    private function patch(UploadPickerRecord $record, int $imageID): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest(
            'PATCH',
            'admin/api/upload-test/records/' . $record->ID,
            'record',
            ['ImageID' => $imageID],
            ['X-SecurityID' => 'jig-token']
        );
    }

    /**
     * @return array<int, array>
     */
    private function walkFields(array $fields): array
    {
        $all = [];
        foreach ($fields as $field) {
            $all[] = $field;
            $all = array_merge($all, $this->walkFields($field['children'] ?? []));
        }
        return $all;
    }

    private function field(array $answer, string $name): array
    {
        $fields = array_values(array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => $field['name'] === $name
        ));
        $this->assertCount(1, $fields);
        return $fields[0];
    }

    private function dataEntry(array $answer, string $name): array
    {
        $entries = array_values(array_filter(
            $answer['state']['fields'],
            fn (array $entry) => $entry['name'] === $name && !str_ends_with($entry['id'], '_Group')
        ));
        $this->assertCount(1, $entries);
        return $entries[0];
    }

    private function assertRefusedAsNotAllowed(HTTPResponse $response): void
    {
        $this->assertStatus(422, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('value_not_allowed', $errors[0]['code']);
        $this->assertSame('ImageID', $errors[0]['field']);
    }

    public function testSingleFileUploadFieldOnASavedRecordIsAnUploadPicker(): void
    {
        $image = $this->createOpenImage();
        $record = $this->createRecord((int) $image->ID, 'With image');
        $this->actAs('administrator');
        $answer = $this->readSchema('admin/api/upload-test/records/' . $record->ID . '/schema');
        $field = $this->field($answer, 'ImageID');
        $names = array_column($this->walkFields($answer['schema']['fields']), 'name');
        $this->assertNotContains('Image', $names);
        $this->assertSame('ApiUploadPicker', $field['component']);
        $file = ComponentRegistry::singleton()->resolveClass(ApiUploadPicker::class);
        $this->assertNotNull($file);
        $this->assertSame($file, $field['componentFile']);
        $this->assertMatchesRegularExpression('#/client/dist/esm/fields/ApiUploadPicker\.js(\?.*)?$#', $field['componentFile']);
        $this->assertSame(UploadField::class, $field['fieldClass']);
        $picker = $field['data']['picker'];
        $keys = array_keys($picker);
        sort($keys);
        $this->assertSame(['kind', 'list', 'multiple', 'selected', 'upload'], $keys);
        $this->assertSame('upload', $picker['kind']);
        $this->assertFalse($picker['multiple']);
        $this->assertSame(Director::baseURL() . 'admin/api/assets/files', $picker['list']);
        $this->assertSame(Director::baseURL() . 'admin/api/assets/files?folder=default', $picker['upload']);
        $this->assertSame([['ID' => (int) $image->ID, 'Title' => 'Upload image']], $picker['selected']);
        $this->assertSame((int) $image->ID, $this->dataEntry($answer, 'ImageID')['value']);
    }

    public static function provideEmptyUploadPickerHasNoSelectedFileAndNoContext(): array
    {
        return [
            'saved record with no image' => [
                'isNew' => false,
            ],
            'new record' => [
                'isNew' => true,
            ],
        ];
    }

    #[DataProvider('provideEmptyUploadPickerHasNoSelectedFileAndNoContext')]
    public function testEmptyUploadPickerHasNoSelectedFileAndNoContext(bool $isNew): void
    {
        $this->actAs('administrator');
        $id = $isNew ? 'new' : (string) $this->createRecord(0, 'No image')->ID;
        $answer = $this->readSchema('admin/api/upload-test/records/' . $id . '/schema');
        $field = $this->field($answer, 'ImageID');
        $this->assertSame('ApiUploadPicker', $field['component']);
        $this->assertSame('upload', $field['data']['picker']['kind']);
        $this->assertSame([], $field['data']['picker']['selected']);
        $this->assertArrayNotHasKey('context', $field['data']['picker']);
        $this->assertSame(0, $this->dataEntry($answer, 'ImageID')['value']);
    }

    public function testManyFileUploadFieldIsServedAsAnUnsupportedField(): void
    {
        $gallery = UploadGalleryRecord::create(['Title' => 'Gallery']);
        $gallery->write();
        $this->actAs('administrator');
        $this->expectProbeLog('warning', '/UploadField/');
        $answer = $this->readSchema('admin/api/upload-test/galleries/' . $gallery->ID . '/schema');
        $field = $this->field($answer, 'Gallery');
        $this->assertSame(UnsupportedField::class, $field['fieldClass']);
        $this->assertSame('ApiUnsupportedField', $field['component']);
        $file = ComponentRegistry::singleton()->resolveClass(UnsupportedField::class);
        $this->assertNotNull($file);
        $this->assertSame($file, $field['componentFile']);
        $this->assertTrue($field['readOnly']);
        $this->assertSame(UploadField::class, $field['data']['unsupported']['className']);
        $this->assertArrayNotHasKey('picker', $field['data']);
    }

    public function testSaveWithTheIDOfAViewableFileOfAnAllowedTypeLinksIt(): void
    {
        $image = $this->createOpenImage();
        $record = $this->createRecord(0, 'Saved');
        $this->actAs('editor');
        $response = $this->patch($record, (int) $image->ID);
        $this->assertStatus(200, $response);
        $this->assertSame((int) $image->ID, $this->decode($response)['ImageID']);
        $this->assertSame((int) $image->ID, (int) UploadPickerRecord::get()->byID($record->ID)->ImageID);
    }

    public function testSaveWithTheIDOfAFileTheUserCannotViewIsRefused(): void
    {
        $open = $this->createOpenImage();
        $closed = $this->createImage('Upload closed', 'secret.png', 'Closed image', ['CanViewType' => 'OnlyTheseUsers']);
        $record = $this->createRecord(0, 'Saved');
        $this->actAs('editor');
        $this->assertRefusedAsNotAllowed($this->patch($record, (int) $closed->ID));
        $this->assertSame(0, (int) UploadPickerRecord::get()->byID($record->ID)->ImageID);
        $this->assertStatus(200, $this->patch($record, (int) $open->ID));
    }

    public function testSaveWithTheIDOfAFileWhoseExtensionTheFieldRefusesIsRefused(): void
    {
        $image = $this->createOpenImage();
        $notes = File::create(['ParentID' => $image->ParentID, 'Title' => 'Notes']);
        $notes->setFromString('Some notes', 'Upload open/notes.txt');
        $notes->write();
        $record = $this->createRecord(0, 'Saved');
        $this->actAs('editor');
        $this->assertRefusedAsNotAllowed($this->patch($record, (int) $notes->ID));
        $this->assertStatus(200, $this->patch($record, (int) $image->ID));
    }

    public static function provideSchemaReadOfAnUploadFieldInsideATabMakesNoFolder(): array
    {
        return [
            'saved record with no image' => [
                'isNew' => false,
            ],
            'new record' => [
                'isNew' => true,
            ],
        ];
    }

    #[DataProvider('provideSchemaReadOfAnUploadFieldInsideATabMakesNoFolder')]
    public function testSchemaReadOfAnUploadFieldInsideATabMakesNoFolder(bool $isNew): void
    {
        $this->actAs('administrator');
        $id = 'new';
        if (!$isNew) {
            $record = UploadTabRecord::create(['Title' => 'Tabbed']);
            $record->write();
            $id = (string) $record->ID;
        }
        $folderCount = Folder::get()->count();
        $answer = $this->readSchema('admin/api/upload-test/tab-records/' . $id . '/schema');
        $this->assertSame('ApiUploadPicker', $this->field($answer, 'ImageID')['component']);
        $this->assertSame($folderCount, Folder::get()->count());
        $this->assertSame(0, Folder::get()->filter('Name', 'Schema read')->count());
    }
}
