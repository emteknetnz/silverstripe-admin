<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Records\RecordWriter;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteDeclared;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteFile;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteHookExtension;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteLabel;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteNote;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteOther;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteRecord;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteSingleton;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteTag;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Model\List\SS_List;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DB;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\Security;

class WriteTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        WriteRecord::class,
        WriteDeclared::class,
        WriteSingleton::class,
        WriteOther::class,
        WriteTag::class,
        WriteLabel::class,
        WriteFile::class,
        WriteNote::class,
    ];

    /**
     * @var array<string, int[]>
     */
    private array $ids = [];

    protected function setUp(): void
    {
        parent::setUp();
        $module = 'write-test';
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            [
                'class' => WriteRecord::class,
                'module' => $module,
                'name' => 'records',
                'variants' => ['settings' => ['method' => 'getSettingsFields']],
            ],
            ['class' => WriteDeclared::class, 'module' => $module, 'name' => 'declared-records'],
            [
                'class' => WriteSingleton::class,
                'module' => $module,
                'name' => 'singleton',
                'singleton' => true,
                'record_method' => 'current',
            ],
        ]);
    }

    private function createStandard(array $extra = []): WriteRecord
    {
        foreach (['other' => WriteOther::class, 'tag' => WriteTag::class, 'label' => WriteLabel::class, 'file' => WriteFile::class] as $key => $class) {
            $this->ids[$key] = [];
            foreach (['One', 'Two'] as $title) {
                $row = $class::create(['Title' => $title]);
                $row->write();
                $this->ids[$key][] = (int) $row->ID;
            }
        }
        $record = WriteRecord::create(array_merge([
            'Title' => 'Original',
            'Body' => '<p>Original</p>',
            'Code' => 'C-1',
            'Internal' => 'I-1',
            'OtherID' => $this->ids['other'][0],
            'ImageID' => $this->ids['file'][0],
        ], $extra));
        $record->write();
        $record->Tags()->add($this->ids['tag'][0]);
        $record->Labels()->add($this->ids['label'][0]);
        return $record;
    }

    private function recordUrl(DataObject|int $record, string $resource = 'records'): string
    {
        return "admin/api/write-test/$resource/" . ($record instanceof DataObject ? $record->ID : $record);
    }

    private function send(
        string $method,
        string $url,
        array|object|string|null $body = null,
        string $schema = 'record',
        array $headers = []
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $headers = array_merge(['X-SecurityID' => 'jig-token'], $headers);
        return $this->apiRequest($method, $url, $schema, $body, $headers);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response, ?string $field = null): array
    {
        $this->assertStatus($status, $response);
        $decoded = $this->decode($response);
        $this->assertCount(1, $decoded['errors']);
        $error = $decoded['errors'][0];
        $this->assertSame($code, $error['code']);
        if ($field === null) {
            $this->assertArrayNotHasKey('field', $error);
        } else {
            $this->assertSame($field, $error['field']);
        }
        return $error;
    }

    private function resolveIDs(mixed $value): mixed
    {
        if ($value === '{other2}') {
            return $this->ids['other'][1];
        }
        return $value === ['{other2}'] ? [$this->ids['other'][1]] : $value;
    }

    private function fresh(int|string $id): ?WriteRecord
    {
        return WriteRecord::get()->byID($id);
    }

    private function relationIDs(SS_List $list): array
    {
        $ids = array_map('intval', $list->column('ID'));
        sort($ids);
        return $ids;
    }

    private function storedValue(string $column, int|string $id): mixed
    {
        return DB::prepared_query("SELECT \"$column\" FROM \"WriteRecord\" WHERE \"ID\" = ?", [$id])->value();
    }

    private function assertUnchanged(WriteRecord $record): void
    {
        $fresh = $this->fresh($record->ID);
        $this->assertSame('Original', $fresh->Title);
        $this->assertSame('<p>Original</p>', $fresh->Body);
        $this->assertSame([$this->ids['tag'][0]], $this->relationIDs($fresh->Tags()));
        $this->assertSame([$this->ids['label'][0]], $this->relationIDs($fresh->Labels()));
        $this->assertSame(2, WriteLabel::get()->count());
        $this->assertSame(0, WriteNote::get()->count());
    }

    public function testSeamListsTheWritableKeysOfTheUsersForm(): void
    {
        $record = $this->createStandard();
        $this->actAs('administrator');
        $admin = Security::getCurrentUser();
        $this->actAs('editor');
        $editor = Security::getCurrentUser();
        $this->actAs('viewer');
        $viewer = Security::getCurrentUser();
        $this->logOut();
        $adminKeys = $record->getApiWritableFields($admin);
        $editorKeys = $record->getApiWritableFields($editor);
        $settingsKeys = $record->getApiWritableFields($admin, 'settings');
        sort($adminKeys);
        sort($editorKeys);
        $this->assertSame(['Body', 'ImageID', 'Labels', 'Notes', 'OtherID', 'Price', 'Tags', 'Title'], $adminKeys);
        $this->assertSame(['Body', 'ImageID', 'Labels', 'OtherID', 'Price', 'Tags', 'Title'], $editorKeys);
        $this->assertSame([], $record->getApiWritableFields($viewer));
        $this->assertSame(['Summary'], $settingsKeys);
    }

    public function testPatchWritesEachKindOfSentKeyAndAnswersTheRecord(): void
    {
        $record = $this->createStandard();
        [$tag1, $tag2] = $this->ids['tag'];
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), [
            'Title' => 'Changed',
            'OtherID' => $this->ids['other'][1],
            'ImageID' => $this->ids['file'][1],
            'Tags' => [$tag1, $tag2],
            'Price' => ['Amount' => 20, 'Currency' => 'USD'],
        ]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $bodyTags = $body['Tags'];
        sort($bodyTags);
        $this->assertSame('Changed', $body['Title']);
        $this->assertSame($this->ids['other'][1], $body['OtherID']);
        $this->assertSame($this->ids['file'][1], $body['ImageID']);
        $this->assertSame([$tag1, $tag2], $bodyTags);
        $this->assertSame('USD', $body['Price']['Currency']);
        $this->assertEquals(20, $body['Price']['Amount']);
        $this->assertSame($body['meta']['etag'], $response->getHeader('ETag'));
        $this->assertSame('no-store', $response->getHeader('Cache-Control'));
        $fresh = $this->fresh($record->ID);
        $this->assertSame('Changed', $fresh->Title);
        $this->assertSame($this->ids['other'][1], (int) $fresh->OtherID);
        $this->assertSame($this->ids['file'][1], (int) $fresh->ImageID);
        $this->assertSame([$tag1, $tag2], $this->relationIDs($fresh->Tags()));
        $this->assertEquals(20, $fresh->PriceAmount);
        $this->assertSame('USD', $fresh->PriceCurrency);
        $this->assertSame('C-1', $fresh->Code);
        $this->assertSame('I-1', $fresh->Internal);
        $this->assertSame([$this->ids['label'][0]], $this->relationIDs($fresh->Labels()));
    }

    public static function provideUploadKeyIsCleared(): array
    {
        return [
            'zero' => ['value' => 0],
            'null' => ['value' => null],
        ];
    }

    #[DataProvider('provideUploadKeyIsCleared')]
    public function testUploadKeyIsCleared(?int $value): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['ImageID' => $value]);
        $this->assertStatus(200, $response);
        $this->assertSame(0, $this->decode($response)['ImageID']);
        $fresh = $this->fresh($record->ID);
        $this->assertSame(0, (int) $fresh->ImageID);
        $this->assertSame('Original', $fresh->Title);
    }

    public function testPartialPatchLeavesUnsentHtmlUntouchedAndSentHtmlGoesThroughItsField(): void
    {
        $record = $this->createStandard();
        DB::prepared_query('UPDATE "WriteRecord" SET "Body" = ? WHERE "ID" = ?', ['<P CLASS="x">Hi</P>', $record->ID]);
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => 'Renamed']);
        $this->assertStatus(200, $response);
        $this->assertSame('<P CLASS="x">Hi</P>', $this->storedValue('Body', $record->ID));
        $this->assertSame('Renamed', $this->storedValue('Title', $record->ID));
        $response = $this->send('PATCH', $this->recordUrl($record), ['Body' => '<P CLASS="x">Hi</P>']);
        $this->assertStatus(200, $response);
        $this->assertSame('<p class="x">Hi</p>', $this->storedValue('Body', $record->ID));
    }

    public function testValidationErrorOfAnUnsentFieldIsIgnoredOnASavedRecordButNotOnASentOne(): void
    {
        $record = WriteRecord::create(['Title' => '']);
        $record->write();
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Body' => '<p>New</p>']);
        $this->assertStatus(200, $response);
        $this->assertSame('<p>New</p>', $this->fresh($record->ID)->Body);
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => '']);
        $error = $this->assertSingleError(422, 'validation_failed', $response, 'Title');
        $this->assertNotSame('', $error['value']);
        $this->assertStringNotContainsString('<', $error['value']);
    }

    public static function provideValidationFailureNamesTheApiKeyAndWritesNothing(): array
    {
        return [
            'record validate on a sent field' => [
                'body' => ['Title' => 'Invalid'],
                'field' => 'Title',
                'value' => 'The title cannot be Invalid',
            ],
            'upload has_one reported by its API key' => [
                'body' => ['Title' => 'Needs image', 'ImageID' => 0],
                'field' => 'ImageID',
                'value' => 'An image is needed',
            ],
            'field with no API key keeps its name' => [
                'body' => ['Title' => 'Bad unmapped'],
                'field' => 'Unmapped',
                'value' => 'Unmapped is wrong',
            ],
            'record error with no field' => [
                'body' => ['Title' => 'Bad record'],
                'field' => null,
                'value' => 'The record is wrong',
            ],
            'form validator on a sent field' => [
                'body' => ['Title' => ''],
                'field' => 'Title',
                'value' => null,
            ],
        ];
    }

    #[DataProvider('provideValidationFailureNamesTheApiKeyAndWritesNothing')]
    public function testValidationFailureNamesTheApiKeyAndWritesNothing(array $body, ?string $field, ?string $value): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $body['Tags'] = [$this->ids['tag'][1]];
        $response = $this->send('PATCH', $this->recordUrl($record), $body);
        $error = $this->assertSingleError(422, 'validation_failed', $response, $field);
        if ($value === null) {
            $this->assertNotSame('', $error['value']);
            $this->assertStringNotContainsString('<', $error['value']);
        } else {
            $this->assertSame($value, $error['value']);
        }
        $fresh = $this->fresh($record->ID);
        $this->assertSame('Original', $fresh->Title);
        $this->assertSame($this->ids['file'][0], (int) $fresh->ImageID);
        $this->assertSame([$this->ids['tag'][0]], $this->relationIDs($fresh->Tags()));
    }

    public static function provideKeyTheSeamDoesNotReturnIsNotWritable(): array
    {
        return [
            'ID' => ['key' => 'ID', 'value' => 99],
            'SecurityID' => ['key' => 'SecurityID', 'value' => 'abc'],
            'read-only field Code' => ['key' => 'Code', 'value' => 'X'],
            'model field not in the form Internal' => ['key' => 'Internal', 'value' => 'X'],
            'unknown key Nope' => ['key' => 'Nope', 'value' => 1],
            'has_one by relation name Other' => ['key' => 'Other', 'value' => '{other2}'],
            'admin-only field Notes for an editor' => ['key' => 'Notes', 'value' => 'X'],
            'settings field Summary without the variant' => ['key' => 'Summary', 'value' => 'X'],
        ];
    }

    #[DataProvider('provideKeyTheSeamDoesNotReturnIsNotWritable')]
    public function testKeyTheSeamDoesNotReturnIsNotWritable(string $key, mixed $value): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => 'Changed', $key => $this->resolveIDs($value)]);
        $this->assertSingleError(422, 'field_not_writable', $response, $key);
        $fresh = $this->fresh($record->ID);
        $this->assertSame('Original', $fresh->Title);
        $this->assertSame('C-1', $fresh->Code);
        $this->assertSame('I-1', $fresh->Internal);
        $this->assertEmpty($fresh->Notes);
        $this->assertEmpty($fresh->Summary);
        $this->assertSame($this->ids['other'][0], (int) $fresh->OtherID);
    }

    public function testTheSameKeysAreWritableWhereTheSeamOffersThem(): void
    {
        $record = $this->createStandard();
        $this->actAs('administrator');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Notes' => 'Admin note']);
        $this->assertStatus(200, $response);
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record) . '?variant=settings', ['Summary' => 'Short']);
        $this->assertStatus(200, $response);
        $fresh = $this->fresh($record->ID);
        $this->assertSame('Admin note', $fresh->Notes);
        $this->assertSame('Short', $fresh->Summary);
    }

    public function testModelThatDeclaresTheSeamIsWrittenByIt(): void
    {
        $record = WriteDeclared::create(['Title' => 'T', 'Code' => 'C']);
        $record->write();
        $this->actAs('editor');
        $url = $this->recordUrl($record, 'declared-records');
        $response = $this->send('PATCH', $url, ['Code' => 'New code']);
        $this->assertStatus(200, $response);
        $this->assertSame('New code', WriteDeclared::get()->byID($record->ID)->Code);
        $response = $this->send('PATCH', $url, ['Title' => 'New title']);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Title');
        $this->assertSame('T', WriteDeclared::get()->byID($record->ID)->Title);
    }

    public function testUnsupportedFieldIsRefusedBeforeAnyOtherKeyCheck(): void
    {
        $record = $this->createStandard();
        $this->actAs('administrator');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Nope' => 'x', 'Legacy' => 'y', 'Title' => 'Changed']);
        $this->assertSingleError(422, 'field_not_supported', $response, 'Legacy');
        $fresh = $this->fresh($record->ID);
        $this->assertSame('Original', $fresh->Title);
        $this->assertEmpty($fresh->Legacy);
    }

    public static function provideArrayValueIsNotScalar(): array
    {
        return [
            'list for Title' => ['key' => 'Title', 'value' => ['a', 'b']],
            'object for Title' => ['key' => 'Title', 'value' => ['a' => 1]],
            'list for has_one OtherID' => ['key' => 'OtherID', 'value' => ['{other2}']],
        ];
    }

    #[DataProvider('provideArrayValueIsNotScalar')]
    public function testArrayValueIsNotScalar(string $key, array $value): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Body' => '<p>Changed</p>', $key => $this->resolveIDs($value)]);
        $this->assertSingleError(422, 'field_not_scalar', $response, $key);
        $fresh = $this->fresh($record->ID);
        $this->assertSame('<p>Original</p>', $fresh->Body);
        $this->assertSame('Original', $fresh->Title);
        $this->assertSame($this->ids['other'][0], (int) $fresh->OtherID);
    }

    public function testCompositeKeyWithAnUnknownInnerKeyIsNotWritable(): void
    {
        $record = $this->createStandard(['PriceAmount' => 5, 'PriceCurrency' => 'NZD']);
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Price' => ['Amount' => 20, 'Nope' => 1]]);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Price');
        $fresh = $this->fresh($record->ID);
        $this->assertEquals(5, $fresh->PriceAmount);
        $this->assertSame('NZD', $fresh->PriceCurrency);
    }

    public function testFieldWithSaveApiIDsIsSavedThroughItAndNeverThroughSaveInto(): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $labels = $this->ids['label'];
        $response = $this->send('PATCH', $this->recordUrl($record), ['Labels' => $labels]);
        $this->assertStatus(200, $response);
        $bodyLabels = $this->decode($response)['Labels'];
        sort($bodyLabels);
        $this->assertSame($labels, $bodyLabels);
        $this->assertSame($labels, $this->relationIDs($this->fresh($record->ID)->Labels()));
        $this->assertSame(2, WriteLabel::get()->count());
    }

    public static function provideThrowAfterWriteRollsBackAndClosesTheTransaction(): array
    {
        return [
            'php error' => ['title' => 'Error after write'],
            'exception' => ['title' => 'Exception after write'],
        ];
    }

    #[DataProvider('provideThrowAfterWriteRollsBackAndClosesTheTransaction')]
    public function testThrowAfterWriteRollsBackAndClosesTheTransaction(string $title): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $this->expectProbeLog('error', '/Boom after write/');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('PATCH', $this->recordUrl($record), [
            'Title' => $title,
            'Tags' => [$this->ids['tag'][1]],
            'Labels' => [$this->ids['label'][1]],
        ]);
        $error = $this->assertSingleError(500, 'server_error', $response);
        $this->assertStringNotContainsString('Boom', $error['value']);
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
        $this->assertUnchanged($record);
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => 'After']);
        $this->assertStatus(200, $response);
        $this->assertSame('After', $this->fresh($record->ID)->Title);
    }

    public function testHookGetsTheWrittenRecordAndTheSentApiKeys(): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        WriteHookExtension::$calls = [];
        RecordWriter::add_extension(WriteHookExtension::class);
        try {
            $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => 'Hooked', 'ImageID' => $this->ids['file'][1]]);
        } finally {
            RecordWriter::remove_extension(WriteHookExtension::class);
        }
        $this->assertStatus(200, $response);
        $this->assertCount(1, WriteHookExtension::$calls);
        $call = WriteHookExtension::$calls[0];
        sort($call['keys']);
        $this->assertSame(WriteRecord::class, $call['class']);
        $this->assertSame((int) $record->ID, $call['id']);
        $this->assertSame('Hooked', $call['storedTitle']);
        $this->assertSame(['ImageID', 'Title'], $call['keys']);
        $this->assertSame(1, WriteNote::get()->count());
    }

    public function testThrowFromTheHookRollsTheWholeWriteBackOnPatchAndOnCreate(): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $count = WriteRecord::get()->count();
        $this->expectProbeLog('error', '/Hook boom/');
        WriteHookExtension::$calls = [];
        RecordWriter::add_extension(WriteHookExtension::class);
        try {
            $patch = $this->send('PATCH', $this->recordUrl($record), ['Title' => 'Hook throws', 'Tags' => [$this->ids['tag'][1]]]);
            $patchError = $this->assertSingleError(500, 'server_error', $patch);
            $this->assertUnchanged($record);
            $post = $this->send('POST', 'admin/api/write-test/records', ['Title' => 'Hook throws']);
            $postError = $this->assertSingleError(500, 'server_error', $post);
        } finally {
            RecordWriter::remove_extension(WriteHookExtension::class);
        }
        $this->assertStringNotContainsString('Hook boom', $patchError['value']);
        $this->assertStringNotContainsString('Hook boom', $postError['value']);
        $this->assertSame($count, WriteRecord::get()->count());
        $this->assertSame(0, WriteRecord::get()->filter('Title', 'Hook throws')->count());
        $this->assertSame(0, WriteNote::get()->count());
    }

    public function testPostCreatesARecord(): void
    {
        $tags = [];
        foreach (['One', 'Two'] as $title) {
            $tag = WriteTag::create(['Title' => $title]);
            $tag->write();
            $tags[] = (int) $tag->ID;
        }
        $this->actAs('editor');
        $response = $this->send('POST', 'admin/api/write-test/records', ['Title' => 'Created', 'Body' => '<p>New</p>', 'Tags' => $tags]);
        $this->assertStatus(201, $response);
        $body = $this->decode($response);
        $bodyTags = $body['Tags'];
        sort($bodyTags);
        $this->assertGreaterThan(0, $body['ID']);
        $this->assertSame('Created', $body['Title']);
        $this->assertSame($tags, $bodyTags);
        $this->assertStringEndsWith('admin/api/write-test/records/' . $body['ID'], $response->getHeader('Location'));
        $this->assertSame($body['meta']['etag'], $response->getHeader('ETag'));
        $fresh = $this->fresh($body['ID']);
        $this->assertSame('Created', $fresh->Title);
        $this->assertSame('<p>New</p>', $fresh->Body);
        $this->assertSame($tags, $this->relationIDs($fresh->Tags()));
    }

    public function testPostRefusals(): void
    {
        WriteSingleton::current();
        $count = WriteRecord::get()->count();
        $this->actAs('viewer');
        $response = $this->send('POST', 'admin/api/write-test/records', ['Title' => 'No']);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->actAs('editor');
        $response = $this->send('POST', 'admin/api/write-test/records', ['Body' => '<p>No title</p>']);
        $this->assertSingleError(422, 'validation_failed', $response, 'Title');
        $response = $this->send('POST', 'admin/api/write-test/singleton', ['Title' => 'No']);
        $this->assertSingleError(404, 'not_found', $response);
        $this->assertSame($count, WriteRecord::get()->count());
    }

    public function testPatchAnswersForbiddenToAViewerAndNotFoundToAUserWhoCannotView(): void
    {
        $record = $this->createStandard();
        $this->actAs('viewer');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => 'No']);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertUnchanged($record);
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => 'No'], 'record', ['Content-Type' => 'text/plain']);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertUnchanged($record);
        $this->actAs('no-permissions');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => 'No']);
        $this->assertSingleError(404, 'not_found', $response);
        $this->assertUnchanged($record);
    }

    public static function provideBodyIsNotAJsonObject(): array
    {
        return [
            'text content type' => [
                'body' => ['Title' => 'No'],
                'headers' => ['Content-Type' => 'text/plain'],
                'status' => 415,
                'code' => 'unsupported_media_type',
            ],
            'list' => ['body' => [1, 2], 'headers' => [], 'status' => 400, 'code' => 'invalid_json'],
            'string' => ['body' => 'Title', 'headers' => [], 'status' => 400, 'code' => 'invalid_json'],
            'empty list' => ['body' => [], 'headers' => [], 'status' => 400, 'code' => 'invalid_json'],
            'no body' => ['body' => null, 'headers' => [], 'status' => 400, 'code' => 'invalid_json'],
        ];
    }

    #[DataProvider('provideBodyIsNotAJsonObject')]
    public function testBodyIsNotAJsonObject(array|string|null $body, array $headers, int $status, string $code): void
    {
        $record = $this->createStandard();
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), $body, 'record', $headers);
        $this->assertSingleError($status, $code, $response);
        $this->assertUnchanged($record);
    }

    public function testPatchOfASingletonWritesItsOneRecord(): void
    {
        $record = WriteSingleton::current();
        $record->Title = 'Site';
        $record->write();
        $url = 'admin/api/write-test/singleton';
        $this->actAs('editor');
        $response = $this->send('PATCH', $url, ['Title' => 'New site']);
        $this->assertStatus(200, $response);
        $this->assertSame('New site', $this->decode($response)['Title']);
        $this->assertSame('New site', WriteSingleton::get()->first()->Title);
        $response = $this->send('PATCH', $url . '/' . $record->ID, ['Title' => 'No']);
        $this->assertSingleError(404, 'not_found', $response);
        $response = $this->send('DELETE', $url, null, 'error');
        $this->assertSingleError(404, 'not_found', $response);
        $this->actAs('viewer');
        $response = $this->send('PATCH', $url, ['Title' => 'No']);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->actAs('no-permissions');
        $response = $this->send('PATCH', $url, ['Title' => 'No']);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertSame(1, WriteSingleton::get()->count());
        $this->assertSame('New site', WriteSingleton::get()->first()->Title);
    }

    public function testDeleteAnswersNoContentOnlyWhereTheUserMayDelete(): void
    {
        $first = WriteRecord::create(['Title' => 'A']);
        $first->write();
        $second = WriteRecord::create(['Title' => 'B']);
        $second->write();
        $url = $this->recordUrl($first);
        $this->actAs('editor');
        $response = $this->send('DELETE', $url, null, 'error');
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertNotNull($this->fresh($first->ID));
        $this->actAs('no-permissions');
        $response = $this->send('DELETE', $url, null, 'error');
        $this->assertSingleError(404, 'not_found', $response);
        $this->assertNotNull($this->fresh($first->ID));
        $this->actAs('administrator');
        $response = $this->send('DELETE', $url, null, 'error');
        $this->assertStatus(204, $response);
        $this->assertSame('', (string) $response->getBody());
        $this->assertNull($this->fresh($first->ID));
        $this->assertNotNull($this->fresh($second->ID));
    }

    public static function provideUnlistedWriteRouteIsNotFound(): array
    {
        return [
            'POST to a record' => ['method' => 'POST', 'url' => 'admin/api/write-test/records/{id}'],
            'PUT to a record' => ['method' => 'PUT', 'url' => 'admin/api/write-test/records/{id}'],
            'DELETE a collection' => ['method' => 'DELETE', 'url' => 'admin/api/write-test/records'],
            'PATCH a schema' => ['method' => 'PATCH', 'url' => 'admin/api/write-test/records/{id}/schema'],
            'POST a new schema' => ['method' => 'POST', 'url' => 'admin/api/write-test/records/new/schema'],
        ];
    }

    #[DataProvider('provideUnlistedWriteRouteIsNotFound')]
    public function testUnlistedWriteRouteIsNotFound(string $method, string $url): void
    {
        $record = $this->createStandard();
        $this->actAs('administrator');
        $body = $method === 'DELETE' ? null : ['Title' => 'No'];
        $response = $this->send($method, str_replace('{id}', (string) $record->ID, $url), $body, 'error');
        $this->assertSingleError(404, 'not_found', $response);
        $this->assertSame('Original', $this->fresh($record->ID)->Title);
    }
}
