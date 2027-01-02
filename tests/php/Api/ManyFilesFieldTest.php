<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Fields\ApiUploadPicker;
use SilverStripe\Admin\Api\Fields\UnsupportedField;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\Api\ManyFilesFieldTest\ManyFilesRecord;
use SilverStripe\Admin\Tests\Api\ManyFilesFieldTest\ScanExtension;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\AssetAdmin\Api\FileUploader;
use SilverStripe\AssetAdmin\Forms\UploadField;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\Assets\Image;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\SecurityToken;

class ManyFilesFieldTest extends ApiTestCase
{
    private const RECORDS = 'admin/api/many-test/records';

    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        ManyFilesRecord::class,
    ];

    protected static $required_extensions = [
        File::class => [ScanExtension::class],
    ];

    /**
     * @var array<string, int>
     */
    private array $files = [];

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(static::class);
        $served = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        Config::modify()->set(ResourceRegistry::class, 'served_classes', array_merge($served, [
            ['class' => ManyFilesRecord::class, 'module' => 'many-test', 'name' => 'records'],
        ]));
        $this->excludeTestOnlySubclasses(File::class);
        // Every form of the record serves the has_many as unsupported, which logs a warning
        $this->expectProbeLog('warning', '/UploadField/');
        $open = Folder::find_or_make('Many files');
        $closed = Folder::find_or_make('Many closed');
        $closed->CanViewType = 'OnlyTheseUsers';
        $closed->write();
        $this->files = [
            'A' => $this->createTextFile($open, 'a.txt', 'File A'),
            'B' => $this->createTextFile($open, 'b.txt', 'File B'),
            'C' => $this->createTextFile($open, 'c.txt', 'File C'),
            'photo' => $this->createPhoto($open),
            'hidden' => $this->createTextFile($closed, 'hidden.txt', 'Hidden file'),
            'folder' => (int) $open->ID,
        ];
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    private function createTextFile(Folder $folder, string $name, string $title): int
    {
        $file = File::create(['ParentID' => $folder->ID, 'Title' => $title]);
        $file->setFromString('Notes of ' . $title, $folder->Name . '/' . $name);
        $file->write();
        return (int) $file->ID;
    }

    private function createPhoto(Folder $folder): int
    {
        $image = Image::create(['ParentID' => $folder->ID, 'Title' => 'Photo']);
        $image->setFromLocalFile(
            dirname(__DIR__, 5) . '/silverstripe/asset-admin/tests/php/Forms/fixtures/testimage.png',
            $folder->Name . '/photo.png'
        );
        $image->write();
        return (int) $image->ID;
    }

    /**
     * @param string[] $keys
     * @return int[]
     */
    private function ids(array $keys): array
    {
        return array_map(fn (string $key) => $this->files[$key], $keys);
    }

    /**
     * @param array<string, string[]> $relations Keys of files by relation name
     */
    private function createRecord(array $relations = [], int $coverID = 0): ManyFilesRecord
    {
        $record = ManyFilesRecord::create(['Title' => 'Record', 'CoverID' => $coverID]);
        $record->write();
        foreach ($relations as $name => $keys) {
            $record->$name()->setByIDList($this->ids($keys));
        }
        return $record;
    }

    /**
     * @return int[]
     */
    private function linked(ManyFilesRecord $record, string $relation): array
    {
        $ids = array_map('intval', ManyFilesRecord::get()->byID($record->ID)->$relation()->column('ID'));
        sort($ids);
        return $ids;
    }

    /**
     * @param int[] $ids
     * @return int[]
     */
    private function sorted(array $ids): array
    {
        sort($ids);
        return $ids;
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function readSchema(int|string $id): array
    {
        $response = $this->apiGet(ManyFilesFieldTest::RECORDS . '/' . $id . '/schema', 'form-schema');
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    private function readRecord(ManyFilesRecord $record): array
    {
        $response = $this->apiGet(ManyFilesFieldTest::RECORDS . '/' . $record->ID, 'record');
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    private function send(string $method, string $url, array $body): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, $url, 'record', $body, ['X-SecurityID' => 'jig-token']);
    }

    private function patch(ManyFilesRecord $record, array $body): HTTPResponse
    {
        return $this->send('PATCH', ManyFilesFieldTest::RECORDS . '/' . $record->ID, $body);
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

    private function stateEntry(array $answer, string $name): array
    {
        $entries = array_values(array_filter(
            $answer['state']['fields'],
            fn (array $entry) => $entry['name'] === $name && !str_ends_with($entry['id'], '_Group')
        ));
        $this->assertCount(1, $entries);
        return $entries[0];
    }

    private function assertUploadAddress(array $context, string $upload): void
    {
        [$path, $queryString] = explode('?', $upload, 2) + [1 => ''];
        $this->assertSame(Director::baseURL() . 'admin/api/assets/files', $path);
        parse_str($queryString, $query);
        $this->assertEquals(['context' => $context], $query);
    }

    private function assertSingleError(string $code, string $field, HTTPResponse $response, int $status = 422): array
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        $this->assertSame($field, $errors[0]['field']);
        return $errors[0];
    }

    public function testSchemaAndRecordOfAManyFileFieldAreThoseOfAPicker(): void
    {
        $record = $this->createRecord(['Documents' => ['A', 'B', 'C']]);
        $this->actAs('editor');
        $answer = $this->readSchema($record->ID);
        $names = array_column($this->walkFields($answer['schema']['fields']), 'name');
        $this->assertNotContains('DocumentsID', $names);
        $field = $this->field($answer, 'Documents');
        $this->assertSame('ApiUploadPicker', $field['component']);
        $file = ComponentRegistry::singleton()->resolveClass(ApiUploadPicker::class);
        $this->assertNotNull($file);
        $this->assertSame($file, $field['componentFile']);
        $this->assertSame(UploadField::class, $field['fieldClass']);
        $this->assertFalse($field['readOnly']);
        $this->assertFalse($field['disabled']);
        $data = $field['data'];
        $this->assertUploadAddress(
            ['record' => 'many-test/records/' . $record->ID, 'relation' => 'Documents'],
            $data['picker']['upload']
        );
        sort($data['picker']['extensions']);
        $this->assertEquals([
            'picker' => [
                'kind' => 'upload',
                'multiple' => true,
                'list' => Director::baseURL() . 'admin/api/assets/files',
                'upload' => $data['picker']['upload'],
                'extensions' => ['png', 'txt'],
                'folder' => $this->files['folder'],
                'canUpload' => true,
                'maxFiles' => null,
                'selected' => [
                    ['ID' => $this->files['A'], 'Title' => 'File A'],
                    ['ID' => $this->files['B'], 'Title' => 'File B'],
                    ['ID' => $this->files['C'], 'Title' => 'File C'],
                ],
                'chooser' => FileUploader::class,
            ],
        ], $data);
        $this->assertTrue($data['picker']['multiple']);
        $entry = $this->stateEntry($answer, 'Documents');
        $this->assertSame($this->ids(['A', 'B', 'C']), $entry['value']);
        $this->assertSame([], $entry['data']);
        $stored = $this->readRecord($record);
        $this->assertSame($this->ids(['A', 'B', 'C']), $stored['Documents']);
        $this->assertSame(2, $this->field($answer, 'Pair')['data']['picker']['maxFiles']);
        $this->assertSame($stored['meta']['etag'], $answer['etag']);
    }

    public function testOneFileFieldOfTheSameRecordIsAPickerOfOneFile(): void
    {
        $record = $this->createRecord([], $this->files['photo']);
        $this->actAs('editor');
        $answer = $this->readSchema($record->ID);
        $field = $this->field($answer, 'CoverID');
        $this->assertSame('ApiUploadPicker', $field['component']);
        $this->assertFalse($field['data']['picker']['multiple']);
        $this->assertEquals([['ID' => $this->files['photo'], 'Title' => 'Photo']], $field['data']['picker']['selected']);
        $this->assertSame($this->files['photo'], $this->stateEntry($answer, 'CoverID')['value']);
        $names = array_column($this->walkFields($answer['schema']['fields']), 'name');
        $this->assertNotContains('Cover', $names);
    }

    public function testLinkedFileThatTheUserCannotViewKeepsItsIDAndGivesNoTitle(): void
    {
        $record = $this->createRecord(['Documents' => ['A', 'hidden']]);
        $this->actAs('editor');
        $response = $this->apiGet(ManyFilesFieldTest::RECORDS . '/' . $record->ID . '/schema', 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $expected = $this->sorted($this->ids(['A', 'hidden']));
        $this->assertSame($expected, $this->sorted((array) $this->stateEntry($answer, 'Documents')['value']));
        $this->assertSame($expected, $this->sorted((array) ($this->readRecord($record)['Documents'] ?? [])));
        $picker = $this->field($answer, 'Documents')['data']['picker'] ?? null;
        $this->assertNotNull($picker);
        $this->assertEquals([['ID' => $this->files['A'], 'Title' => 'File A']], $picker['selected']);
        $this->assertStringNotContainsString('Hidden file', (string) $response->getBody());
    }

    public function testHasManyOfFilesStaysUnsupported(): void
    {
        $record = $this->createRecord(['Scans' => ['A']]);
        $this->actAs('editor');
        $answer = $this->readSchema($record->ID);
        $field = $this->field($answer, 'Scans');
        $this->assertSame(UnsupportedField::class, $field['fieldClass']);
        $this->assertSame('ApiUnsupportedField', $field['component']);
        $this->assertTrue($field['readOnly']);
        $this->assertArrayNotHasKey('picker', $field['data']);
        $this->assertNull($this->stateEntry($answer, 'Scans')['value']);
        $this->assertArrayNotHasKey('Scans', $this->readRecord($record));
        $response = $this->patch($record, ['Scans' => $this->ids(['B'])]);
        $this->assertSingleError('field_not_writable', 'Scans', $response);
        $this->assertSame($this->ids(['A']), $this->linked($record, 'Scans'));
    }

    public static function provideSaveLinksExactlyTheSentFiles(): array
    {
        return [
            'a file added' => [
                'keys' => ['A', 'B', 'C'],
            ],
            'a file removed' => [
                'keys' => ['B'],
            ],
            'the files changed' => [
                'keys' => ['C'],
            ],
            'an empty list' => [
                'keys' => [],
            ],
            'the same file twice' => [
                'keys' => ['C', 'C'],
            ],
        ];
    }

    #[DataProvider('provideSaveLinksExactlyTheSentFiles')]
    public function testSaveLinksExactlyTheSentFiles(array $keys): void
    {
        $record = $this->createRecord(['Documents' => ['A', 'B']]);
        $this->actAs('editor');
        $before = $this->readRecord($record)['meta']['etag'];
        $fileCount = File::get()->count();
        $response = $this->patch($record, ['Documents' => $this->ids($keys)]);
        $this->assertStatus(200, $response);
        $expected = $this->sorted(array_values(array_unique($this->ids($keys))));
        $this->assertSame($expected, $this->linked($record, 'Documents'));
        $answer = $this->decode($response);
        $stored = $this->readRecord($record);
        $this->assertSame($expected, $this->sorted($answer['Documents']));
        $this->assertSame($expected, $this->sorted($stored['Documents']));
        $this->assertSame($stored['meta']['etag'], $answer['meta']['etag']);
        $this->assertNotSame($before, $answer['meta']['etag']);
        $this->assertSame($fileCount, File::get()->count());
    }

    public function testSaveOfAnotherKeyKeepsTheFiles(): void
    {
        $record = $this->createRecord(['Documents' => ['A', 'B'], 'Pair' => ['A', 'B', 'C']]);
        $this->actAs('editor');
        $this->assertStatus(200, $this->patch($record, ['Title' => 'Changed']));
        $this->assertSame('Changed', ManyFilesRecord::get()->byID($record->ID)->Title);
        $this->assertSame($this->sorted($this->ids(['A', 'B'])), $this->linked($record, 'Documents'));
        $this->assertSame($this->sorted($this->ids(['A', 'B', 'C'])), $this->linked($record, 'Pair'));
    }

    public function testLinkedFileThatTheUserCannotViewStaysLinkedWhenItsIDIsSent(): void
    {
        $record = $this->createRecord(['Documents' => ['A', 'hidden']]);
        $this->actAs('editor');
        $this->assertStatus(200, $this->patch($record, ['Documents' => $this->ids(['A', 'hidden', 'B'])]));
        $this->assertSame($this->sorted($this->ids(['A', 'hidden', 'B'])), $this->linked($record, 'Documents'));
        $this->assertStatus(200, $this->patch($record, ['Documents' => $this->ids(['A', 'B'])]));
        $this->assertSame($this->sorted($this->ids(['A', 'B'])), $this->linked($record, 'Documents'));
    }

    public function testNewFileThatTheUserCannotViewIsRefused(): void
    {
        $record = $this->createRecord(['Documents' => ['A']]);
        $this->actAs('editor');
        $response = $this->patch($record, ['Documents' => $this->ids(['A', 'hidden'])]);
        $this->assertSingleError('value_not_allowed', 'Documents', $response);
        $this->assertSame($this->ids(['A']), $this->linked($record, 'Documents'));
    }

    public static function provideIDThatTheFieldRefusesWritesNothing(): array
    {
        return [
            'a text file in a field of images' => [
                'key' => 'A',
                'value' => null,
            ],
            'an ID that no file has' => [
                'key' => null,
                'value' => 999999,
            ],
            'the ID of a folder' => [
                'key' => 'folder',
                'value' => null,
            ],
            'a text' => [
                'key' => null,
                'value' => 'File B',
            ],
        ];
    }

    #[DataProvider('provideIDThatTheFieldRefusesWritesNothing')]
    public function testIDThatTheFieldRefusesWritesNothing(?string $key, int|string|null $value): void
    {
        $record = $this->createRecord(['Pictures' => ['photo']]);
        $this->actAs('editor');
        $list = [$this->files['photo'], $key === null ? $value : $this->files[$key]];
        $response = $this->patch($record, ['Title' => 'Changed', 'Pictures' => $list]);
        $this->assertSingleError('value_not_allowed', 'Pictures', $response);
        $this->assertSame('Record', ManyFilesRecord::get()->byID($record->ID)->Title);
        $this->assertSame($this->ids(['photo']), $this->linked($record, 'Pictures'));
    }

    public static function provideMoreFilesThanTheLimitAreRefused(): array
    {
        return [
            'an empty relation' => [
                'linked' => [],
                'sent' => ['A', 'B', 'C'],
            ],
            'a hidden file counted' => [
                'linked' => ['A', 'hidden'],
                'sent' => ['A', 'hidden', 'B'],
            ],
        ];
    }

    #[DataProvider('provideMoreFilesThanTheLimitAreRefused')]
    public function testMoreFilesThanTheLimitAreRefused(array $linked, array $sent): void
    {
        $record = $this->createRecord(['Pair' => $linked]);
        $this->actAs('editor');
        $response = $this->patch($record, ['Title' => 'Changed', 'Pair' => $this->ids($sent)]);
        $error = $this->assertSingleError('validation_failed', 'Pair', $response);
        $this->assertSame('You can only upload 2 files.', $error['value']);
        $this->assertSame('Record', ManyFilesRecord::get()->byID($record->ID)->Title);
        $this->assertSame($this->sorted($this->ids($linked)), $this->linked($record, 'Pair'));
        $this->assertStatus(200, $this->patch($record, ['Pair' => $this->ids(['A', 'B'])]));
        $this->assertStatus(200, $this->patch($record, ['Pair' => $this->ids(['A', 'B', 'B'])]));
    }

    public function testNewRecordTakesFiles(): void
    {
        $this->actAs('editor');
        $answer = $this->readSchema('new');
        $picker = $this->field($answer, 'Documents')['data']['picker'] ?? null;
        $this->assertNotNull($picker);
        $this->assertTrue($picker['multiple']);
        $this->assertSame([], $picker['selected']);
        $this->assertSame([], $this->stateEntry($answer, 'Documents')['value']);
        $this->assertUploadAddress([
            'record' => 'many-test/records/new',
            'relation' => 'Documents',
            'class' => ManyFilesRecord::class,
            'parent' => '0',
        ], $picker['upload']);
        $response = $this->send('POST', ManyFilesFieldTest::RECORDS, [
            'Title' => 'New',
            'Documents' => $this->ids(['A', 'B']),
        ]);
        $this->assertStatus(201, $response);
        $this->assertSame($this->ids(['A', 'B']), $this->decode($response)['Documents']);
        $record = ManyFilesRecord::get()->byID($this->decode($response)['ID']);
        $this->assertSame($this->sorted($this->ids(['A', 'B'])), $this->linked($record, 'Documents'));
        $refused = $this->send('POST', ManyFilesFieldTest::RECORDS, [
            'Title' => 'Too many',
            'Pair' => $this->ids(['A', 'B', 'C']),
        ]);
        $this->assertSingleError('validation_failed', 'Pair', $refused);
        $this->assertSame(1, ManyFilesRecord::get()->count());
    }

    public function testViewerReadsTheFilesAndCannotWriteThem(): void
    {
        $record = $this->createRecord(['Documents' => ['A', 'B']]);
        $this->actAs('editor');
        $editorPicker = $this->field($this->readSchema($record->ID), 'Documents')['data']['picker'] ?? [];
        $this->actAs('viewer');
        $answer = $this->readSchema($record->ID);
        $field = $this->field($answer, 'Documents');
        $this->assertSame('ApiUploadPicker', $field['component']);
        $this->assertTrue($field['readOnly']);
        $this->assertTrue($field['data']['picker']['multiple']);
        $this->assertEquals([
            ['ID' => $this->files['A'], 'Title' => 'File A'],
            ['ID' => $this->files['B'], 'Title' => 'File B'],
        ], $field['data']['picker']['selected']);
        $this->assertSame($this->ids(['A', 'B']), $this->stateEntry($answer, 'Documents')['value']);
        $keys = array_keys($field['data']['picker']);
        $editorKeys = array_keys($editorPicker);
        sort($keys);
        sort($editorKeys);
        $this->assertSame($editorKeys, $keys);
        $response = $this->patch($record, ['Documents' => $this->ids(['A'])]);
        $this->assertStatus(403, $response);
        $this->assertSame('forbidden', $this->decode($response)['errors'][0]['code']);
        $this->assertSame($this->sorted($this->ids(['A', 'B'])), $this->linked($record, 'Documents'));
    }

    public function testUploadToTheAddressOfTheFieldGoesToItsFolderAndLinksNothing(): void
    {
        $record = $this->createRecord();
        $this->actAs('administrator');
        $upload = $this->field($this->readSchema($record->ID), 'Documents')['data']['picker']['upload'] ?? null;
        $this->assertNotNull($upload);
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $response = $this->apiRequest('POST', ltrim($upload, '/'), 'record', 'Some notes', [
            'Content-Type' => 'application/octet-stream',
            'Content-Disposition' => 'attachment; filename="new.txt"',
            'X-SecurityID' => 'jig-token',
        ]);
        $this->assertStatus(201, $response);
        $uploaded = $this->decode($response);
        $this->assertSame($this->files['folder'], $uploaded['ParentID']);
        $this->assertSame([], $this->linked($record, 'Documents'));
        $this->assertStatus(200, $this->patch($record, ['Documents' => [$uploaded['ID']]]));
        $this->assertSame([$uploaded['ID']], $this->linked($record, 'Documents'));
    }

    public function testOneFileFieldRefusesAList(): void
    {
        $record = $this->createRecord();
        $this->actAs('editor');
        $response = $this->patch($record, ['CoverID' => [$this->files['photo']]]);
        $this->assertSingleError('field_not_scalar', 'CoverID', $response);
        $this->assertStatus(200, $this->patch($record, ['CoverID' => $this->files['photo']]));
        $this->assertSame($this->files['photo'], (int) ManyFilesRecord::get()->byID($record->ID)->CoverID);
    }
}
