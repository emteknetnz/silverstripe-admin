<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Forms\ServedSchemaFactory;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Api\Fields\ApiMultiPicker;
use SilverStripe\Admin\Api\Fields\ApiSinglePicker;
use SilverStripe\Admin\Api\Fields\ApiTreePicker;
use SilverStripe\Admin\Api\Fields\UnsupportedField;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\Api\SchemaTest\SchemaFile;
use SilverStripe\Admin\Tests\Api\SchemaTest\SchemaRecord;
use SilverStripe\Admin\Tests\Api\SchemaTest\SchemaSingleton;
use SilverStripe\Admin\Tests\Api\SchemaTest\SchemaTag;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Kernel;
use SilverStripe\Forms\CheckboxField;
use SilverStripe\Forms\CompositeField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormAction;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\SearchableDropdownField;
use SilverStripe\Forms\LiteralField;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\TextField;
use SilverStripe\Forms\TreeDropdownField;
use SilverStripe\Forms\HTMLEditor\HTMLEditorConfig;
use SilverStripe\Security\Group;
use SilverStripe\Security\PermissionRole;
use SilverStripe\Security\Security;
use SilverStripe\TinyMCE\TinyMCEConfig;

class SchemaTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        SchemaRecord::class,
        SchemaFile::class,
        SchemaTag::class,
        SchemaSingleton::class,
    ];

    private string $editorIdentifier = '';

    /**
     * @var array<string, HTMLEditorConfig>
     */
    private array $editorConfigs = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->editorIdentifier = HTMLEditorConfig::get_active_identifier();
        // The API takes the only registered config, whatever the groups of the user name
        foreach (array_keys(HTMLEditorConfig::get_available_configs_map()) as $identifier) {
            $this->editorConfigs[$identifier] = HTMLEditorConfig::get($identifier);
            HTMLEditorConfig::set_config($identifier);
        }
        HTMLEditorConfig::set_config('schema-test', TinyMCEConfig::create());
        HTMLEditorConfig::set_active_identifier('schema-test');
        Config::modify()->set(TinyMCEConfig::class, 'editor_css', []);
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            [
                'class' => SchemaRecord::class,
                'module' => 'schema-test',
                'name' => 'records',
                'variants' => ['settings' => ['method' => 'getSettingsFields']],
            ],
            [
                'class' => SchemaSingleton::class,
                'module' => 'schema-test',
                'name' => 'singleton',
                'singleton' => true,
                'record_method' => 'current',
            ],
        ]);
    }

    protected function tearDown(): void
    {
        HTMLEditorConfig::set_config('schema-test');
        foreach ($this->editorConfigs as $identifier => $config) {
            HTMLEditorConfig::set_config($identifier, $config);
        }
        HTMLEditorConfig::set_active_identifier($this->editorIdentifier);
        parent::tearDown();
    }

    private function createFullRecord(): SchemaRecord
    {
        $file = SchemaFile::create(['Title' => 'File']);
        $file->write();
        $record = SchemaRecord::create([
            'Title' => 'Tom & <Jerry>',
            'Body' => '<p>Hello <strong>world</strong></p>',
            'PriceAmount' => 12.5,
            'PriceCurrency' => 'NZD',
            'Code' => 'R-1',
            'Subtitle' => 'Sub',
            'IsFeatured' => true,
            'Notes' => 'Note one',
            'ImageID' => $file->ID,
        ]);
        $record->write();
        foreach (['One', 'Two'] as $title) {
            $tag = SchemaTag::create(['Title' => $title]);
            $tag->write();
            $record->Tags()->add($tag);
        }
        return $record;
    }

    private function createEmptyRecord(): SchemaRecord
    {
        $record = SchemaRecord::create(['Title' => 'Empty']);
        $record->write();
        return $record;
    }

    private function recordUrl(SchemaRecord $record): string
    {
        return 'admin/api/schema-test/records/' . $record->ID;
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function readRecord(string $url): array
    {
        $response = $this->apiGet($url, 'record');
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    private function readSchema(string $url): array
    {
        $response = $this->apiGet($url, 'form-schema');
        $this->assertStatus(200, $response);
        return $this->decode($response);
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

    /**
     * @return array<int, array>
     */
    private function leafFields(array $answer): array
    {
        return array_values(array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => !array_key_exists('children', $field)
        ));
    }

    /**
     * @return array<int, string>
     */
    private function leafNames(array $answer): array
    {
        $names = array_column($this->leafFields($answer), 'name');
        sort($names);
        return $names;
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

    private function unhashed(string $name): string
    {
        return Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/Api/SchemaTest/' . $name;
    }

    private function registerExtensionAndSlot(): void
    {
        $module = 'silverstripe/admin:tests/php/Api/SchemaTest/';
        Config::modify()->set(ComponentRegistry::class, SchemaRecord::class, [
            'extensions' => ['e' => $module . 'ext.js'],
            'slots' => ['actions' => ['go' => $module . 'go.js']],
        ]);
    }

    private function assertShippedSlots(array $slots): void
    {
        $keys = array_keys($slots);
        sort($keys);
        $this->assertSame(['actions', 'form-bottom', 'form-top'], $keys);
        $this->assertSame([], $slots['actions']);
        $this->assertSame([], $slots['form-bottom']);
        $this->assertCount(1, $slots['form-top']);
        $this->assertMatchesRegularExpression(
            '#^' . preg_quote(
                Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/slots/RecordStatus.js',
                '#'
            ) . '(\?h=[0-9a-f]{12})?$#',
            $slots['form-top'][0]
        );
    }

    private function sortedKeys(array $answer): array
    {
        $keys = array_keys($answer);
        sort($keys);
        return $keys;
    }

    public function testSchemaOfSavedRecordHasAnswerShapeFormNameAddressAndToken(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $url = $this->recordUrl($record);
        $recordBody = $this->readRecord($url);
        $response = $this->apiGet($url . '/schema', 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $this->assertSame(['etag', 'meta', 'schema', 'state'], $this->sortedKeys($answer));
        $this->assertSame('ApiForm_records_' . $record->ID, $answer['schema']['name']);
        $this->assertSame($answer['schema']['id'], $answer['state']['id']);
        $this->assertSame($recordBody['links']['self'], $answer['schema']['action']);
        $this->assertSame($recordBody['meta']['etag'], $answer['etag']);
        $this->assertSame($answer['etag'], $response->getHeader('ETag'));
    }

    public function testFieldAndStateNamesAreApiKeysAtAnyDepth(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema($this->recordUrl($record) . '/schema');
        $expected = [
            'Body',
            'Code',
            'ImageID',
            'Intro',
            'IsFeatured',
            'Price',
            'Subtitle',
            'Tags',
            'Title',
            'Unmapped',
        ];
        $this->assertSame($expected, $this->leafNames($answer));
        $names = array_merge(
            array_column($this->walkFields($answer['schema']['fields']), 'name'),
            array_column($answer['schema']['actions'], 'name'),
            array_column($answer['state']['fields'], 'name')
        );
        foreach ($names as $name) {
            $this->assertStringEndsNotWith('[]', $name);
            $this->assertNotSame('Image', $name);
        }
        $stateByID = array_column($answer['state']['fields'], null, 'id');
        foreach ($this->leafFields($answer) as $field) {
            $this->assertArrayHasKey($field['id'], $stateByID);
            $this->assertSame($field['name'], $stateByID[$field['id']]['name']);
        }
    }

    public static function provideStateValuesEqualTheRepresentationValues(): array
    {
        return [
            'full record' => ['isFull' => true],
            'empty record' => ['isFull' => false],
        ];
    }

    #[DataProvider('provideStateValuesEqualTheRepresentationValues')]
    public function testStateValuesEqualTheRepresentationValues(bool $isFull): void
    {
        $this->actAs('administrator');
        $record = $isFull ? $this->createFullRecord() : $this->createEmptyRecord();
        $url = $this->recordUrl($record);
        $recordBody = $this->readRecord($url);
        $answer = $this->readSchema($url . '/schema');
        $keys = array_diff(array_keys($recordBody), ['ID', 'meta', 'links']);
        $this->assertSame(
            ['Body', 'Code', 'ImageID', 'IsFeatured', 'Price', 'Subtitle', 'Tags', 'Title'],
            array_values(array_intersect(['Body', 'Code', 'ImageID', 'IsFeatured', 'Price', 'Subtitle', 'Tags', 'Title'], $keys))
        );
        foreach ($keys as $key) {
            $this->assertSame($recordBody[$key], $this->dataEntry($answer, $key)['value']);
        }
        if ($isFull) {
            $this->assertSame((int) $record->ImageID, $this->dataEntry($answer, 'ImageID')['value']);
            $tags = $this->dataEntry($answer, 'Tags')['value'];
            $this->assertCount(2, $tags);
            $this->assertContainsOnly('int', $tags);
            $this->assertTrue($this->dataEntry($answer, 'IsFeatured')['value']);
            $this->assertEquals(
                ['Amount' => $recordBody['Price']['Amount'], 'Currency' => 'NZD'],
                $this->dataEntry($answer, 'Price')['value']
            );
            $this->assertSame('<p>Hello <strong>world</strong></p>', $this->dataEntry($answer, 'Body')['value']);
        } else {
            $this->assertSame(0, $this->dataEntry($answer, 'ImageID')['value']);
            $this->assertSame([], $this->dataEntry($answer, 'Tags')['value']);
            $this->assertFalse($this->dataEntry($answer, 'IsFeatured')['value']);
        }
    }

    public function testLiteralFieldStateValueIsCastHtml(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema($this->recordUrl($record) . '/schema');
        $this->assertSame(['html' => '<p>Read <em>this</em></p>'], $this->dataEntry($answer, 'Intro')['value']);
    }

    public function testStructuralEntrySharingItsChildIdTakesGroupSuffix(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema($this->recordUrl($record) . '/schema');
        $leaves = array_values(array_filter(
            $this->leafFields($answer),
            fn (array $field) => $field['name'] === 'Subtitle'
        ));
        $this->assertCount(1, $leaves);
        $leafID = $leaves[0]['id'];
        $this->assertStringEndsWith('_Subtitle', $leafID);
        $parents = array_values(array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => in_array($leafID, array_column($field['children'] ?? [], 'id'), true)
        ));
        $this->assertCount(1, $parents);
        $this->assertSame($leafID . '_Group', $parents[0]['id']);
        $schemaIDs = array_merge(
            array_column($this->walkFields($answer['schema']['fields']), 'id'),
            array_column($answer['schema']['actions'], 'id')
        );
        $this->assertSame($schemaIDs, array_values(array_unique($schemaIDs)));
        $stateIDs = array_column($answer['state']['fields'], 'id');
        $this->assertSame($stateIDs, array_values(array_unique($stateIDs)));
        $this->assertContains($leafID . '_Group', $stateIDs);
        $this->assertContains($leafID, $stateIDs);
    }

    public function testFieldActionUrlsAreRemoved(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema($this->recordUrl($record) . '/schema');
        $fields = $this->walkFields($answer['schema']['fields']);
        $byName = array_column($fields, null, 'name');
        $this->assertArrayNotHasKey('optionUrl', $byName['Code']);
        foreach (['urlTemplate', 'previewLink', 'lookupEndpoint', 'handler'] as $key) {
            $this->assertArrayNotHasKey($key, $byName['Code']['data']);
        }
        $this->assertSame('plain', $byName['Code']['data']['mode']);
        $this->assertArrayNotHasKey('optionUrl', $byName['Tags']);
        foreach ($fields as $field) {
            foreach ([$field, $field['data']] as $level) {
                foreach ($level as $key => $value) {
                    $this->assertDoesNotMatchRegularExpression('/^url|(url|link|endpoint)$/i', (string) $key);
                    if (is_string($value)) {
                        $this->assertStringNotContainsString('/field/', $value);
                    }
                }
            }
        }
    }

    public function testFieldsCarryNoValidation(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $response = $this->apiGet($this->recordUrl($record) . '/schema', 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $entries = array_merge($this->walkFields($answer['schema']['fields']), $answer['schema']['actions']);
        foreach ($entries as $entry) {
            $this->assertArrayNotHasKey('validation', $entry);
            $this->assertArrayNotHasKey('customValidationMessage', $entry);
        }
        $this->assertStringNotContainsString('A title is needed', (string) $response->getBody());
    }

    public static function provideFormschemaRequestHeaderChangesNothing(): array
    {
        return [
            'schema only' => ['header' => 'schema'],
            'state only' => ['header' => 'state'],
            'with errors' => ['header' => 'schema,state,errors'],
        ];
    }

    #[DataProvider('provideFormschemaRequestHeaderChangesNothing')]
    public function testFormschemaRequestHeaderChangesNothing(string $header): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $url = $this->recordUrl($record) . '/schema';
        $expected = $this->readSchema($url);
        $response = $this->apiRequest('GET', $url, 'form-schema', null, ['X-Formschema-Request' => $header]);
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $this->assertArrayHasKey('schema', $answer);
        $this->assertArrayHasKey('state', $answer);
        $this->assertEquals($expected, $answer);
    }

    public function testVariantSchemaUsesVariantMethodAndToken(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $url = $this->recordUrl($record);
        $settings = $this->readRecord($url . '?variant=settings');
        $response = $this->apiGet($url . '/schema?variant=settings', 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $this->assertSame(['Notes'], $this->leafNames($answer));
        $this->assertSame('Note one', $this->dataEntry($answer, 'Notes')['value']);
        $this->assertSame('ApiForm_records_' . $record->ID, $answer['schema']['name']);
        $this->assertSame($settings['meta']['etag'], $answer['etag']);
        $this->assertSame($answer['etag'], $response->getHeader('ETag'));
        $invalid = $this->apiRequest('GET', $url . '/schema?variant=nope', 'form-schema');
        $this->assertStatus(400, $invalid);
        $this->assertSame('invalid_variant', $this->decode($invalid)['errors'][0]['code']);
    }

    public function testSchemaOfNewRecordHasNewNameDefaultsAndNoToken(): void
    {
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/schema-test/records/new/schema', 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $this->assertSame(['meta', 'schema', 'state'], $this->sortedKeys($answer));
        $this->assertNull($response->getHeader('ETag'));
        $this->assertSame('ApiForm_records_new', $answer['schema']['name']);
        $this->assertSame($answer['schema']['id'], $answer['state']['id']);
        $this->assertSame(Director::baseURL() . 'admin/api/schema-test/records', $answer['schema']['action']);
        $expected = [
            'Body',
            'Code',
            'ImageID',
            'Intro',
            'IsFeatured',
            'Price',
            'Subtitle',
            'Tags',
            'Title',
            'Unmapped',
        ];
        $this->assertSame($expected, $this->leafNames($answer));
        $this->assertSame(0, $this->dataEntry($answer, 'ImageID')['value']);
        $this->assertSame([], $this->dataEntry($answer, 'Tags')['value']);
        $this->assertFalse($this->dataEntry($answer, 'IsFeatured')['value']);
    }

    public function testSingletonSchemaHasItsOwnAddressNameAndToken(): void
    {
        $singleton = SchemaSingleton::current();
        $singleton->Title = 'Site';
        $singleton->write();
        $url = 'admin/api/schema-test/singleton';
        $this->actAs('administrator');
        $record = $this->readRecord($url);
        $answer = $this->readSchema($url . '/schema');
        $this->assertSame(['etag', 'meta', 'schema', 'state'], $this->sortedKeys($answer));
        $this->assertSame('ApiForm_singleton_' . $singleton->ID, $answer['schema']['name']);
        $this->assertSame($record['links']['self'], $answer['schema']['action']);
        $this->assertSame(Director::baseURL() . $url, $answer['schema']['action']);
        $this->assertSame($record['meta']['etag'], $answer['etag']);
        $this->assertSame('Site', $this->dataEntry($answer, 'Title')['value']);
        $this->actAs('no-permissions');
        $denied = $this->apiRequest('GET', $url . '/schema', 'form-schema');
        $this->assertStatus(403, $denied);
        $this->assertSame('forbidden', $this->decode($denied)['errors'][0]['code']);
    }

    public function testSchemaAddressesThatAreNotServedStayNotFound(): void
    {
        $record = $this->createFullRecord();
        SchemaSingleton::current();
        $recordUrl = $this->recordUrl($record);
        $requests = [
            ['role' => 'no-permissions', 'url' => $recordUrl . '/schema'],
            ['role' => 'administrator', 'url' => 'admin/api/schema-test/singleton/new/schema'],
            ['role' => 'administrator', 'url' => $recordUrl . '/schema/extra'],
            ['role' => 'administrator', 'url' => 'admin/api/schema-test/records/999999/schema'],
            ['role' => 'administrator', 'url' => 'admin/api/schema-test/records/0/schema'],
        ];
        foreach ($requests as $request) {
            $this->actAs($request['role']);
            $response = $this->apiRequest('GET', $request['url'], 'form-schema');
            $this->assertStatus(404, $response, $request['url']);
            $this->assertSame('not_found', $this->decode($response)['errors'][0]['code']);
        }
    }

    public function testSavedRecordSchemaMetaEqualsTheRecordsExtensionsAndSlots(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $this->registerExtensionAndSlot();
        $url = $this->recordUrl($record);
        $recordBody = $this->readRecord($url);
        $answer = $this->readSchema($url . '/schema');
        $this->assertSame(['etag', 'meta', 'schema', 'state'], $this->sortedKeys($answer));
        $this->assertSame(['extensions', 'slots'], $this->sortedKeys($answer['meta']));
        $this->assertSame([$this->unhashed('ext.js')], $answer['meta']['extensions']);
        $this->assertSame($recordBody['meta']['extensions'], $answer['meta']['extensions']);
        $slots = $answer['meta']['slots'];
        $recordSlots = $recordBody['meta']['slots'];
        ksort($slots);
        ksort($recordSlots);
        $this->assertSame($recordSlots, $slots);
        $this->assertSame([$this->unhashed('go.js')], $slots['actions']);
    }

    public function testNewRecordSchemaHasMetaWithTheClassExtensionsAndSlots(): void
    {
        $this->actAs('administrator');
        $this->registerExtensionAndSlot();
        $answer = $this->readSchema('admin/api/schema-test/records/new/schema');
        $this->assertSame(['meta', 'schema', 'state'], $this->sortedKeys($answer));
        $this->assertSame(['extensions', 'slots'], $this->sortedKeys($answer['meta']));
        $this->assertSame([$this->unhashed('ext.js')], $answer['meta']['extensions']);
        $this->assertSame(['actions', 'form-bottom', 'form-top'], $this->sortedKeys($answer['meta']['slots']));
        $this->assertSame([$this->unhashed('go.js')], $answer['meta']['slots']['actions']);
        $this->assertSame([], $answer['meta']['slots']['form-bottom']);
        $this->assertCount(1, $answer['meta']['slots']['form-top']);
        $this->assertStringContainsString(
            'client/dist/esm/slots/RecordStatus.js',
            $answer['meta']['slots']['form-top'][0]
        );
    }

    public function testSchemaMetaIsThereInProductionWithoutWarnings(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $kernel = Injector::inst()->get(Kernel::class);
        try {
            $kernel->setEnvironment('live');
            $answer = $this->readSchema($this->recordUrl($record) . '/schema');
        } finally {
            $kernel->setEnvironment('dev');
        }
        $this->assertSame(['extensions', 'slots'], $this->sortedKeys($answer['meta']));
        $this->assertSame([], $answer['meta']['extensions']);
        $this->assertShippedSlots($answer['meta']['slots']);
    }

    public function testEachSchemaFieldThatResolvesHasComponentFileAtAnyDepth(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $module = 'silverstripe/admin:tests/php/Api/SchemaTest/';
        Config::modify()->set(ComponentRegistry::class, TextField::class, [
            'component' => $module . 'text.js',
            'exact' => true,
        ]);
        Config::modify()->set(ComponentRegistry::class, CompositeField::class, [
            'component' => $module . 'group.js',
            'exact' => true,
        ]);
        $answer = $this->readSchema($this->recordUrl($record) . '/schema');
        $fields = $this->walkFields($answer['schema']['fields']);
        $leaves = $this->leafFields($answer);
        foreach (['Title', 'Unmapped', 'Subtitle'] as $name) {
            $matching = array_values(array_filter($leaves, fn (array $field) => $field['name'] === $name));
            $this->assertCount(1, $matching);
            $this->assertSame($this->unhashed('text.js'), $matching[0]['componentFile']);
        }
        $matching = array_values(array_filter($leaves, fn (array $field) => $field['name'] === 'Code'));
        $this->assertCount(1, $matching);
        $this->assertArrayNotHasKey('componentFile', $matching[0]);
        $groups = array_values(array_filter($fields, fn (array $field) => str_ends_with($field['id'], '_Group')));
        $this->assertCount(1, $groups);
        $this->assertSame($this->unhashed('group.js'), $groups[0]['componentFile']);
        $structural = array_filter($fields, fn (array $field) => in_array($field['name'], ['Root', 'Main'], true));
        $this->assertNotEmpty($structural);
        foreach ($structural as $field) {
            $this->assertArrayNotHasKey('componentFile', $field);
        }
    }

    public function testOnlyFieldsOfTheFiveCoreClassesHaveComponentFileWithTheShippedConfig(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema($this->recordUrl($record) . '/schema');
        $expected = [
            'Title' => 'TextField',
            'Unmapped' => 'TextField',
            'Subtitle' => 'TextField',
            'IsFeatured' => 'CheckboxField',
            'Intro' => 'LiteralField',
        ];
        $base = Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/fields/';
        $files = array_map(fn (string $class) => $base . $class . '.js', $expected);
        // The HTML editor's component is the file of its own module
        $files['Body'] = Director::baseURL()
            . '_resources/vendor/silverstripe/htmleditor-tinymce/client/dist/esm/fields/HtmlEditorField.js';
        $fields = $this->walkFields($answer['schema']['fields']);
        $this->assertNotEmpty($fields);
        foreach ($fields as $field) {
            if (array_key_exists('children', $field) || !isset($files[$field['name']])) {
                $this->assertArrayNotHasKey('componentFile', $field);
                continue;
            }
            $pattern = '#^' . preg_quote($files[$field['name']], '#') . '(\?h=[0-9a-f]{12})?$#';
            $this->assertMatchesRegularExpression($pattern, $field['componentFile'] ?? '');
        }
        $named = array_column($this->leafFields($answer), 'name');
        $named = array_values(array_intersect($named, array_keys($files)));
        $this->assertEqualsCanonicalizing(array_keys($files), $named);
    }

    public static function provideEachFieldHasItsFormFieldClass(): array
    {
        return [
            'saved record' => ['isNew' => false],
            'new record' => ['isNew' => true],
        ];
    }

    #[DataProvider('provideEachFieldHasItsFormFieldClass')]
    public function testEachFieldHasItsFormFieldClass(bool $isNew): void
    {
        $this->actAs('administrator');
        $url = $isNew
            ? 'admin/api/schema-test/records/new/schema'
            : $this->recordUrl($this->createFullRecord()) . '/schema';
        $answer = $this->readSchema($url);
        $fields = $this->walkFields($answer['schema']['fields']);
        $this->assertNotEmpty($fields);
        foreach ($fields as $field) {
            $this->assertArrayHasKey('fieldClass', $field);
            $this->assertIsString($field['fieldClass']);
            $this->assertTrue(class_exists($field['fieldClass']));
            $this->assertTrue(is_a($field['fieldClass'], FormField::class, true));
        }
        $classes = [];
        foreach ($this->leafFields($answer) as $field) {
            $classes[$field['name']] = $field['fieldClass'] ?? null;
        }
        $this->assertSame(TextField::class, $classes['Title'] ?? null);
        $this->assertSame(TextField::class, $classes['Unmapped'] ?? null);
        $this->assertSame(TextField::class, $classes['Subtitle'] ?? null);
        $this->assertSame(CheckboxField::class, $classes['IsFeatured'] ?? null);
        $this->assertSame(LiteralField::class, $classes['Intro'] ?? null);
        $groups = array_values(array_filter($fields, fn (array $field) => str_ends_with($field['id'], '_Group')));
        $this->assertCount(1, $groups);
        $this->assertSame(CompositeField::class, $groups[0]['fieldClass'] ?? null);
        $byName = array_column($fields, null, 'name');
        $this->assertSame(TabSet::class, $byName['Root']['fieldClass'] ?? null);
        $this->assertSame(Tab::class, $byName['Main']['fieldClass'] ?? null);
    }

    public static function provideActionsCarryTheirFormFieldClass(): array
    {
        return [
            'record form' => ['isRecordless' => false],
            'record-less form' => ['isRecordless' => true],
        ];
    }

    #[DataProvider('provideActionsCarryTheirFormFieldClass')]
    public function testActionsCarryTheirFormFieldClass(bool $isRecordless): void
    {
        $this->actAs('administrator');
        $form = Form::create(
            Controller::create(),
            'ApiForm_records_new',
            FieldList::create(TextField::create('Title')),
            FieldList::create(FormAction::create('doSave', 'Save'))
        );
        $form->disableSecurityToken();
        $form->setFormAction('admin/api/schema-test/records');
        $factory = ServedSchemaFactory::singleton();
        if ($isRecordless) {
            $answer = $factory->createFilterSchema($form);
        } else {
            $entry = ResourceRegistry::singleton()->findByAddress('schema-test', 'records');
            $context = ApiContext::create(Security::getCurrentUser(), $entry, SchemaRecord::create(), false);
            $answer = $factory->createSchema($form, $context);
        }
        $this->assertCount(1, $answer['schema']['actions']);
        $this->assertSame(FormAction::class, $answer['schema']['actions'][0]['fieldClass'] ?? null);
        $this->assertCount(1, $answer['schema']['fields']);
        $this->assertSame(TextField::class, $answer['schema']['fields'][0]['fieldClass'] ?? null);
    }

    private function serveExtraClasses(array $extra): void
    {
        $served = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        Config::modify()->set(ResourceRegistry::class, 'served_classes', array_merge($served, $extra));
    }

    private function leafNamed(array $answer, string $name): array
    {
        $matching = array_values(array_filter(
            $this->leafFields($answer),
            fn (array $field) => $field['name'] === $name
        ));
        $this->assertCount(1, $matching);
        return $matching[0];
    }

    public static function provideEachPickerIsServedWithItsOwnFile(): array
    {
        return [
            'single' => [
                'component' => 'ApiSinglePicker',
                'kind' => 'list',
                'multiple' => false,
                'name' => 'ImageID',
            ],
            'multiple' => [
                'component' => 'ApiMultiPicker',
                'kind' => 'list',
                'multiple' => true,
                'name' => 'Tags',
            ],
            'tree' => [
                'component' => 'ApiTreePicker',
                'kind' => 'tree',
                'multiple' => false,
                'name' => 'ParentID',
            ],
        ];
    }

    #[DataProvider('provideEachPickerIsServedWithItsOwnFile')]
    public function testEachPickerIsServedWithItsOwnFile(
        string $component,
        string $kind,
        bool $multiple,
        string $name
    ): void {
        $registry = ComponentRegistry::singleton();
        $unsupported = $registry->resolveClass(UnsupportedField::class);
        $this->assertNotNull($unsupported);
        $expectedFile = match ($component) {
            'ApiSinglePicker' => $registry->resolveClass(ApiSinglePicker::class),
            'ApiMultiPicker' => $registry->resolveClass(ApiMultiPicker::class),
            'ApiTreePicker' => $registry->resolveClass(ApiTreePicker::class),
        };
        $this->assertNotNull($expectedFile);
        $this->assertNotSame($unsupported, $expectedFile);
        $this->serveExtraClasses([
            ['class' => SchemaFile::class, 'module' => 'schema-test', 'name' => 'files'],
            ['class' => SchemaTag::class, 'module' => 'schema-test', 'name' => 'tags'],
            ['class' => Group::class, 'module' => 'framework', 'name' => 'groups', 'hierarchy' => true, 'group' => 'ParentID'],
        ]);
        $this->actAs('administrator');
        $factory = ServedSchemaFactory::singleton();
        if ($name === 'Tags') {
            $answer = $this->readSchema($this->recordUrl($this->createFullRecord()) . '/schema');
        } elseif ($name === 'ParentID') {
            $form = Form::create(
                Controller::create(),
                'ApiForm_groups_new',
                FieldList::create(TreeDropdownField::create('ParentID', 'Parent', Group::class)),
                FieldList::create()
            );
            $form->disableSecurityToken();
            $form->setFormAction('admin/api/framework/groups');
            $answer = $factory->createFilterSchema($form);
        } else {
            $record = $this->createFullRecord();
            $form = Form::create(
                Controller::create(),
                'ApiForm_records_' . $record->ID,
                FieldList::create(SearchableDropdownField::create('Image', 'Image', SchemaFile::get())),
                FieldList::create()
            );
            $form->disableSecurityToken();
            $form->setFormAction('admin/api/schema-test/records');
            $entry = ResourceRegistry::singleton()->findByAddress('schema-test', 'records');
            $answer = $factory->createSchema($form, ApiContext::create(Security::getCurrentUser(), $entry, $record, false));
        }
        $field = $this->leafNamed($answer, $name);
        $this->assertSame($component, $field['component']);
        $this->assertTrue(array_key_exists('componentFile', $field));
        $this->assertSame($expectedFile, $field['componentFile']);
        $this->assertSame($kind, $field['data']['picker']['kind']);
        $this->assertSame($multiple, $field['data']['picker']['multiple']);
    }

    public function testGroupSchemaNamesRolesAndPermissionsAndKeepsTheUnnamedLiteralEmpty(): void
    {
        $this->serveExtraClasses([['class' => Group::class, 'module' => 'framework', 'name' => 'groups']]);
        $this->actAs('administrator');
        PermissionRole::create(['Title' => 'Schema role'])->write();
        $group = Group::create(['Title' => 'Schema group']);
        $group->write();
        $answer = $this->readSchema('admin/api/framework/groups/' . $group->ID . '/schema');
        $roles = $this->leafNamed($answer, 'Roles');
        $this->assertSame('Roles', $roles['title']);
        $this->assertSame('MultiSelect', $roles['schemaType']);
        $permissions = $this->leafNamed($answer, 'Permissions');
        $this->assertSame('Permissions', $permissions['title']);
        $this->assertSame('MultiSelect', $permissions['schemaType']);
        $this->assertSame('Group name', $this->leafNamed($answer, 'Title')['title']);
        $literals = array_values(array_filter(
            $this->leafFields($answer),
            fn (array $field) => $field['fieldClass'] === LiteralField::class
        ));
        $this->assertCount(1, $literals);
        $this->assertSame('Structural', $literals[0]['schemaType']);
        $this->assertSame('', $literals[0]['title']);
    }

    public function testDataFieldWithEmptyOrFalseTitleGetsTheRecordsFieldLabel(): void
    {
        $this->serveExtraClasses([['class' => Group::class, 'module' => 'framework', 'name' => 'groups']]);
        $this->actAs('administrator');
        $group = Group::create(['Title' => 'Schema group']);
        $group->write();
        $form = Form::create(
            Controller::create(),
            'ApiForm_groups_' . $group->ID,
            FieldList::create(
                TextField::create('Title', ''),
                TextField::create('Description', false),
                TextField::create('Code', 'My code')
            ),
            FieldList::create()
        );
        $form->disableSecurityToken();
        $form->setFormAction('admin/api/framework/groups');
        $entry = ResourceRegistry::singleton()->findByAddress('framework', 'groups');
        $answer = ServedSchemaFactory::singleton()->createSchema(
            $form,
            ApiContext::create(Security::getCurrentUser(), $entry, $group, false)
        );
        $this->assertSame('Group name', $this->leafNamed($answer, 'Title')['title']);
        $this->assertSame('Description', $this->leafNamed($answer, 'Description')['title']);
        $this->assertSame('My code', $this->leafNamed($answer, 'Code')['title']);
    }

    public function testRecordlessFormKeepsAnEmptyTitle(): void
    {
        $this->actAs('administrator');
        $form = Form::create(
            Controller::create(),
            'ApiForm_records_new',
            FieldList::create(TextField::create('Title', '')),
            FieldList::create()
        );
        $form->disableSecurityToken();
        $form->setFormAction('admin/api/schema-test/records');
        $answer = ServedSchemaFactory::singleton()->createFilterSchema($form);
        $this->assertCount(1, $answer['schema']['fields']);
        $this->assertSame('Title', $answer['schema']['fields'][0]['name']);
        $this->assertSame('', $answer['schema']['fields'][0]['title']);
    }
}
