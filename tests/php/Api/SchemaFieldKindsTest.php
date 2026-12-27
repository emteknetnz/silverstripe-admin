<?php

namespace SilverStripe\Admin\Tests\Api;

use Monolog\Handler\TestHandler;
use PHPUnit\Framework\Attributes\DataProvider;
use Psr\Log\LoggerInterface;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Api\Fields\LayoutEntryField;
use SilverStripe\Admin\Api\Fields\RelationGridField;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest\KindsItem;
use SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest\KindsLayoutField;
use SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest\KindsLegacyField;
use SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest\KindsLegacyRecord;
use SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest\KindsNote;
use SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest\KindsOtherLegacyField;
use SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest\KindsRecord;
use SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest\KindsSecret;
use SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest\KindsSingleton;
use SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest\KindsTag;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Kernel;
use SilverStripe\Forms\TextField;
use SilverStripe\Security\Group;

class SchemaFieldKindsTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        KindsTag::class,
        KindsItem::class,
        KindsNote::class,
        KindsSecret::class,
        KindsRecord::class,
        KindsLegacyRecord::class,
        KindsSingleton::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $this->serveClasses(true);
    }

    private function serveClasses(bool $withGroups): void
    {
        $served = [
            [
                'class' => KindsRecord::class,
                'module' => 'kinds-test',
                'name' => 'records',
                'variants' => ['settings' => ['method' => 'getSettingsFields']],
                'relations' => [
                    'LinkedTags' => ['sort' => 'SortOrder', 'link_existing' => false, 'remove' => 'delete'],
                ],
            ],
            ['class' => KindsLegacyRecord::class, 'module' => 'kinds-test', 'name' => 'legacy-records'],
            [
                'class' => KindsSingleton::class,
                'module' => 'kinds-test',
                'name' => 'singleton',
                'singleton' => true,
                'record_method' => 'current',
            ],
            ['class' => KindsTag::class, 'module' => 'kinds-test', 'name' => 'tags'],
            ['class' => KindsItem::class, 'module' => 'kinds-test', 'name' => 'items', 'sort' => 'Sort'],
            ['class' => KindsSecret::class, 'module' => 'kinds-test', 'name' => 'secrets', 'context_only' => true],
        ];
        if ($withGroups) {
            $served[] = ['class' => Group::class, 'module' => 'framework', 'name' => 'groups'];
        }
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $served);
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', []);
    }

    private function createFullRecord(): KindsRecord
    {
        $owner = KindsTag::create(['Title' => 'A & B']);
        $owner->write();
        $record = KindsRecord::create(['Title' => 'Full', 'Code' => 'K-1', 'OwnerID' => $owner->ID]);
        $record->write();
        foreach (['One', 'Two'] as $title) {
            $tag = KindsTag::create(['Title' => $title]);
            $tag->write();
            $record->Tags()->add($tag);
        }
        $group = Group::create(['Title' => 'Kinds viewers']);
        $group->write();
        $record->Viewers()->add($group);
        KindsItem::create(['Title' => 'Item', 'RecordID' => $record->ID])->write();
        $linked = KindsTag::create(['Title' => 'Linked']);
        $linked->write();
        $record->LinkedTags()->add($linked, ['SortOrder' => 1]);
        return $record;
    }

    private function createEmptyRecord(): KindsRecord
    {
        $record = KindsRecord::create(['Title' => 'Empty']);
        $record->write();
        return $record;
    }

    private function createLegacyRecord(): KindsLegacyRecord
    {
        $record = KindsLegacyRecord::create(['Title' => 'Legacy title', 'Legacy' => 'Old value', 'Archived' => 'Gone']);
        $record->write();
        return $record;
    }

    private function expectLegacyWarnings(): void
    {
        $this->expectProbeLog('warning', '/KindsLegacyField|KindsOtherLegacyField/');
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

    private function assertNoFieldNamed(array $answer, string $name): void
    {
        $schemaNames = array_column($this->walkFields($answer['schema']['fields']), 'name');
        $this->assertNotContains($name, $schemaNames);
        $this->assertNotContains($name, array_column($answer['state']['fields'], 'name'));
    }

    private function sortKeys(array $array): array
    {
        ksort($array);
        return $array;
    }

    private function relationOf(array $answer, string $name): array
    {
        $field = $this->field($answer, $name);
        $this->assertSame('RelationGrid', $field['component']);
        $this->assertSame('Structural', $field['schemaType']);
        $relation = $this->sortKeys($field['data']['relation']);
        $relation['columns'] = array_map(fn (array $column) => $this->sortKeys($column), $relation['columns']);
        return $relation;
    }

    private function pickerOf(array $answer, string $name): array
    {
        $picker = $this->field($answer, $name)['data']['picker'];
        $picker['context'] = $this->sortKeys($picker['context']);
        return $picker;
    }

    public function testUnsupportedFieldsAreServedAsApiUnsupportedFieldReadOnlyWithTheirClass(): void
    {
        $this->actAs('administrator');
        $this->expectLegacyWarnings();
        $record = $this->createLegacyRecord();
        $url = 'admin/api/kinds-test/legacy-records/' . $record->ID;
        $recordBody = $this->readRecord($url);
        $answer = $this->readSchema($url . '/schema');
        $this->assertSame(['Archived', 'Legacy', 'Title'], $this->leafNames($answer));
        $this->assertNoFieldNamed($answer, 'Decor');
        $legacy = $this->field($answer, 'Legacy');
        $this->assertSame('ApiUnsupportedField', $legacy['component']);
        $this->assertTrue($legacy['readOnly']);
        $this->assertSame(['className' => KindsLegacyField::class], $legacy['data']['unsupported']);
        $archived = $this->field($answer, 'Archived');
        $this->assertSame('ApiUnsupportedField', $archived['component']);
        $this->assertTrue($archived['readOnly']);
        $this->assertSame(['className' => KindsOtherLegacyField::class], $archived['data']['unsupported']);
        $this->assertSame('Old value', $this->dataEntry($answer, 'Legacy')['value']);
        $this->assertSame('Gone', $this->dataEntry($answer, 'Archived')['value']);
        $this->assertSame($recordBody['Legacy'], $this->dataEntry($answer, 'Legacy')['value']);
        $this->assertSame($recordBody['Archived'], $this->dataEntry($answer, 'Archived')['value']);
    }

    public static function provideDevModeNamesEachUnsupportedClassInMetaWarnings(): array
    {
        return [
            'saved record' => ['isNew' => false],
            'new record' => ['isNew' => true],
        ];
    }

    #[DataProvider('provideDevModeNamesEachUnsupportedClassInMetaWarnings')]
    public function testDevModeNamesEachUnsupportedClassInMetaWarnings(bool $isNew): void
    {
        $this->actAs('administrator');
        $this->expectLegacyWarnings();
        $record = $this->createLegacyRecord();
        $url = 'admin/api/kinds-test/legacy-records/' . ($isNew ? 'new' : $record->ID) . '/schema';
        $answer = $this->readSchema($url);
        $warnings = $answer['meta']['warnings'];
        $this->assertCount(2, $warnings);
        $this->assertContainsOnly('string', $warnings);
        $this->assertCount(1, array_filter($warnings, fn (string $text) => str_contains($text, KindsLegacyField::class)));
        $this->assertCount(1, array_filter($warnings, fn (string $text) => str_contains($text, KindsOtherLegacyField::class)));
        $this->assertCount(0, array_filter($warnings, fn (string $text) => str_contains($text, 'KindsDecorField')));
    }

    public function testEachFormBuildSendsAWarningNamingTheClassToTheLogger(): void
    {
        $this->actAs('administrator');
        $this->expectLegacyWarnings();
        $record = $this->createLegacyRecord();
        $handler = new TestHandler();
        Injector::inst()->get(LoggerInterface::class)->pushHandler($handler);
        $this->readSchema('admin/api/kinds-test/legacy-records/' . $record->ID . '/schema');
        $this->assertTrue($handler->hasWarningThatContains(KindsLegacyField::class));
        $this->assertTrue($handler->hasWarningThatContains(KindsOtherLegacyField::class));
    }

    public function testProductionAnswerHasNoMetaWarningsButStillServesTheFields(): void
    {
        $this->actAs('administrator');
        $this->expectLegacyWarnings();
        $record = $this->createLegacyRecord();
        $kernel = Injector::inst()->get(Kernel::class);
        try {
            $kernel->setEnvironment('live');
            $answer = $this->readSchema('admin/api/kinds-test/legacy-records/' . $record->ID . '/schema');
        } finally {
            $kernel->setEnvironment('dev');
        }
        $this->assertFalse(array_key_exists('warnings', $answer['meta'] ?? []));
        $legacy = $this->field($answer, 'Legacy');
        $this->assertSame('ApiUnsupportedField', $legacy['component']);
        $this->assertTrue($legacy['readOnly']);
    }

    public function testUnsupportedFieldKeyStaysReadableInTheRepresentation(): void
    {
        $this->actAs('administrator');
        $this->expectLegacyWarnings();
        $record = $this->createLegacyRecord();
        $body = $this->readRecord('admin/api/kinds-test/legacy-records/' . $record->ID);
        $this->assertSame('Old value', $body['Legacy']);
        $this->assertSame('Gone', $body['Archived']);
        $this->assertArrayNotHasKey('Decor', $body);
    }

    public function testLayoutEntryIsAStructuralEntryWithLayoutDataOnly(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $url = 'admin/api/kinds-test/records/' . $record->ID;
        $recordBody = $this->readRecord($url);
        $answer = $this->readSchema($url . '/schema');
        $area = $this->field($answer, 'Area');
        $this->assertSame('Structural', $area['schemaType']);
        $this->assertSame(['layout' => ['area' => 5]], $area['data']);
        $this->assertArrayNotHasKey('componentFile', $area);
        $this->assertNoFieldNamed($answer, 'Board');
        $this->assertArrayNotHasKey('Area', $recordBody);
        $this->assertArrayNotHasKey('Board', $recordBody);
        $this->assertFalse(array_key_exists('warnings', $answer['meta'] ?? []));
    }

    public function testLayoutEntryTakesTheComponentAndSlotsOfTheFormFieldClass(): void
    {
        $resources = Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/Api/SchemaFieldKindsTest/';
        Config::modify()->merge(ComponentRegistry::class, 'declared_slots', [KindsLayoutField::class => ['toolbar']]);
        Config::modify()->set(ComponentRegistry::class, KindsLayoutField::class, [
            'component' => 'silverstripe/admin:tests/php/Api/SchemaFieldKindsTest/area-entry.js',
            'slots' => [
                'toolbar' => [
                    'area-toolbar' => 'silverstripe/admin:tests/php/Api/SchemaFieldKindsTest/area-toolbar.js',
                ],
            ],
        ]);
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $area = $this->field($answer, 'Area');
        $this->assertSame($resources . 'area-entry.js', $area['componentFile']);
        $this->assertSame(
            ['layout' => ['area' => 5], 'slots' => ['toolbar' => [$resources . 'area-toolbar.js']]],
            $area['data']
        );
        $this->assertSame('Structural', $area['schemaType']);
        $this->assertSame(LayoutEntryField::class, $area['fieldClass']);
    }

    public function testLayoutEntryHasEveryDeclaredSlotOfTheFormFieldClassEvenWithNoEntry(): void
    {
        Config::modify()->merge(ComponentRegistry::class, 'declared_slots', [KindsLayoutField::class => ['toolbar']]);
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $area = $this->field($answer, 'Area');
        $this->assertSame(['layout' => ['area' => 5], 'slots' => ['toolbar' => []]], $area['data']);
        $this->assertArrayNotHasKey('componentFile', $area);
    }

    public function testLayoutEntryCreatedFromAFieldTakesItsRegistryClass(): void
    {
        $entry = LayoutEntryField::createFrom(KindsLayoutField::create('Area'), ['area' => 5]);
        $this->assertSame(KindsLayoutField::class, $entry->getRegistryClass());
        $field = KindsLayoutField::create('Area');
        $field->setRegistryClass(TextField::class);
        $entry = LayoutEntryField::createFrom($field, ['area' => 5]);
        $this->assertSame(TextField::class, $entry->getRegistryClass());
        $entry = LayoutEntryField::createFrom(KindsLayoutField::create('Area'), ['area' => 5]);
        $this->assertSame(KindsLayoutField::class, $entry->performReadonlyTransformation()->getRegistryClass());
    }

    public function testLayoutEntryIsLeftOutWhenItIsEmptyForTheCurrentMember(): void
    {
        $this->actAs('editor');
        $record = $this->createFullRecord();
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $this->assertNoFieldNamed($answer, 'Area');
        $this->assertNoFieldNamed($answer, 'Board');
    }

    public function testRelationGridOverAServedRelationIsRelationGridWithFullRelationData(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $base = Director::baseURL() . 'admin/api/kinds-test/records/' . $record->ID;
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $this->assertArrayNotHasKey('relations', $answer['schema']);
        $related = array_values(array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => in_array('Code', array_column($field['children'] ?? [], 'name'), true)
        ));
        $this->assertCount(1, $related);
        $this->assertSame(['LineItems', 'Code', 'LinkedTags', 'Favourites'], array_column($related[0]['children'], 'name'));
        $expected = [
            'LineItems' => [
                'name' => 'LineItems',
                'title' => 'Line items',
                'kind' => 'has_many',
                'list' => $base . '/line-items',
                'resource' => 'kinds-test/items',
                'columns' => [
                    ['name' => 'Title', 'title' => 'Item title', 'sortable' => true],
                    ['name' => 'Summary', 'title' => 'Summary text', 'sortable' => false],
                ],
                'sort' => 'Sort',
                'canCreate' => true,
                'canLink' => false,
                'remove' => 'delete',
                'readOnly' => false,
                'bulk' => ['remove'],
                'extensions' => [],
                'editable' => [],
                'foreignKey' => 'RecordID',
                'versioned' => false,
            ],
            'LinkedTags' => [
                'name' => 'LinkedTags',
                'title' => 'Linked tags',
                'kind' => 'many_many',
                'list' => $base . '/linked-tags',
                'resource' => 'kinds-test/tags',
                'columns' => [['name' => 'Title', 'title' => 'Tag', 'sortable' => true]],
                'sort' => 'SortOrder',
                'canCreate' => true,
                'canLink' => false,
                'remove' => 'delete',
                'readOnly' => false,
                'bulk' => ['remove'],
                'extensions' => [],
                'editable' => [],
                'foreignKey' => null,
                'versioned' => false,
            ],
            'Favourites' => [
                'name' => 'Favourites',
                'title' => 'Favourites',
                'kind' => 'many_many',
                'list' => $base . '/favourites',
                'resource' => 'kinds-test/tags',
                'columns' => [['name' => 'Title', 'title' => 'Tag', 'sortable' => true]],
                'sort' => null,
                'canCreate' => false,
                'canLink' => true,
                'remove' => 'unlink',
                'readOnly' => false,
                'bulk' => ['remove'],
                'extensions' => [],
                'editable' => [],
                'foreignKey' => null,
                'versioned' => false,
            ],
        ];
        foreach ($expected as $name => $relation) {
            $relation = $this->sortKeys($relation);
            $relation['columns'] = array_map(fn (array $column) => $this->sortKeys($column), $relation['columns']);
            $this->assertSame($relation, $this->relationOf($answer, $name));
        }
        foreach (['Notes', 'Secrets', 'Orphan'] as $name) {
            $this->assertNoFieldNamed($answer, $name);
        }
    }

    public function testRelationGridColumnsAreTheListFieldsOfTheChildEntry(): void
    {
        $served = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($served as $index => $entry) {
            if ($entry['name'] === 'items') {
                $served[$index]['list_fields'] = ['Sort', 'Title', 'Summary'];
            }
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $served);
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $this->assertSame([
            ['name' => 'Sort', 'sortable' => true, 'title' => 'Sort'],
            ['name' => 'Title', 'sortable' => true, 'title' => 'Item title'],
            ['name' => 'Summary', 'sortable' => false, 'title' => 'Summary text'],
        ], $this->relationOf($answer, 'LineItems')['columns']);
    }

    public static function provideRelationGridColumnsHideTheSecretsFromSorting(): array
    {
        return [
            'a Password column' => [
                'summaryFields' => ['Title' => 'Item title', 'Password' => 'Secret code'],
                'hiddenFields' => [],
                'expected' => [
                    ['name' => 'Title', 'sortable' => true, 'title' => 'Item title'],
                    ['name' => 'Password', 'sortable' => false, 'title' => 'Secret code'],
                ],
            ],
            'a hidden_fields column' => [
                'summaryFields' => ['Title' => 'Item title', 'Sort' => 'Position'],
                'hiddenFields' => ['Sort'],
                'expected' => [
                    ['name' => 'Title', 'sortable' => true, 'title' => 'Item title'],
                    ['name' => 'Sort', 'sortable' => false, 'title' => 'Position'],
                ],
            ],
        ];
    }

    #[DataProvider('provideRelationGridColumnsHideTheSecretsFromSorting')]
    public function testRelationGridColumnsHideTheSecretsFromSorting(
        array $summaryFields,
        array $hiddenFields,
        array $expected
    ): void {
        Config::modify()->set(KindsItem::class, 'summary_fields', $summaryFields);
        Config::modify()->set(KindsItem::class, 'hidden_fields', $hiddenFields);
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $this->assertSame($expected, $this->relationOf($answer, 'LineItems')['columns']);
    }

    public static function provideRelationGridExtensionsAreThoseOfTheChildEntry(): array
    {
        return [
            'administrator' => [
                'role' => 'administrator',
            ],
            'viewer' => [
                'role' => 'viewer',
            ],
        ];
    }

    #[DataProvider('provideRelationGridExtensionsAreThoseOfTheChildEntry')]
    public function testRelationGridExtensionsAreThoseOfTheChildEntry(string $role): void
    {
        $url = Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/Api/SchemaFieldKindsTest/item-list.js';
        Config::modify()->set(ComponentRegistry::class, KindsItem::class, [
            'extensions' => ['item-list' => 'silverstripe/admin:tests/php/Api/SchemaFieldKindsTest/item-list.js'],
        ]);
        $this->actAs($role);
        $record = $this->createFullRecord();
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $lineItems = $this->relationOf($answer, 'LineItems');
        $this->assertSame([$url], $lineItems['extensions']);
        $this->assertSame($role === 'viewer', $lineItems['readOnly']);
        $this->assertSame([], $this->relationOf($answer, 'LinkedTags')['extensions']);
        $this->assertSame([], $this->relationOf($answer, 'Favourites')['extensions']);
    }

    public static function provideRelationGridFlagsFollowTheUser(): array
    {
        return [
            'editor' => [
                'role' => 'editor',
                'expected' => [
                    'LineItems' => ['canCreate' => true, 'canLink' => false, 'readOnly' => false],
                    'LinkedTags' => ['canCreate' => false, 'canLink' => false, 'readOnly' => false],
                    'Favourites' => ['canCreate' => false, 'canLink' => true, 'readOnly' => false],
                ],
            ],
            'viewer' => [
                'role' => 'viewer',
                'expected' => [
                    'LineItems' => ['canCreate' => false, 'canLink' => false, 'readOnly' => true],
                    'LinkedTags' => ['canCreate' => false, 'canLink' => false, 'readOnly' => true],
                    'Favourites' => ['canCreate' => false, 'canLink' => false, 'readOnly' => true],
                ],
            ],
        ];
    }

    #[DataProvider('provideRelationGridFlagsFollowTheUser')]
    public function testRelationGridFlagsFollowTheUser(string $role, array $expected): void
    {
        $this->actAs($role);
        $record = $this->createFullRecord();
        $base = Director::baseURL() . 'admin/api/kinds-test/records/' . $record->ID;
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $lists = ['LineItems' => '/line-items', 'LinkedTags' => '/linked-tags', 'Favourites' => '/favourites'];
        $removes = ['LineItems' => 'delete', 'LinkedTags' => 'delete', 'Favourites' => 'unlink'];
        foreach ($expected as $name => $flags) {
            $relation = $this->relationOf($answer, $name);
            $this->assertSame($flags['canCreate'], $relation['canCreate']);
            $this->assertSame($flags['canLink'], $relation['canLink']);
            $this->assertSame($flags['readOnly'], $relation['readOnly']);
            $this->assertSame($base . $lists[$name], $relation['list']);
            $this->assertSame($removes[$name], $relation['remove']);
        }
    }

    public function testRepresentationHasNoKeyForAGridAndTheSchemaTokenMatchesTheRecords(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $url = 'admin/api/kinds-test/records/' . $record->ID;
        $recordBody = $this->readRecord($url);
        $answer = $this->readSchema($url . '/schema');
        foreach (['LineItems', 'LinkedTags', 'Favourites', 'Notes', 'Secrets', 'Orphan'] as $name) {
            $this->assertArrayNotHasKey($name, $recordBody);
        }
        $this->assertArrayHasKey('Tags', $recordBody);
        $this->assertSame($recordBody['meta']['etag'], $answer['etag']);
    }

    public function testListPickersOnASavedRecordCarryContextAndSelected(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $tags = Director::baseURL() . 'admin/api/kinds-test/tags';
        $groups = Director::baseURL() . 'admin/api/framework/groups';
        $address = 'kinds-test/records/' . $record->ID;
        $answer = $this->readSchema('admin/api/' . $address . '/schema');
        $this->assertSame('ApiSinglePicker', $this->field($answer, 'OwnerID')['component']);
        $owner = $this->pickerOf($answer, 'OwnerID');
        $this->assertSame('list', $owner['kind']);
        $this->assertFalse($owner['multiple']);
        $this->assertSame($tags, $owner['list']);
        $this->assertSame(['record' => $address, 'relation' => 'Owner'], $owner['context']);
        $this->assertSame([['ID' => (int) $record->OwnerID, 'Title' => 'A & B']], $owner['selected']);
        $this->assertSame('ApiMultiPicker', $this->field($answer, 'Tags')['component']);
        $tagPicker = $this->pickerOf($answer, 'Tags');
        $this->assertSame('list', $tagPicker['kind']);
        $this->assertTrue($tagPicker['multiple']);
        $this->assertSame($tags, $tagPicker['list']);
        $this->assertSame(['record' => $address, 'relation' => 'Tags'], $tagPicker['context']);
        $selected = $tagPicker['selected'];
        usort($selected, fn (array $a, array $b) => $a['ID'] <=> $b['ID']);
        $expectedTags = [];
        foreach ($record->Tags()->sort('ID') as $tag) {
            $expectedTags[] = ['ID' => (int) $tag->ID, 'Title' => $tag->Title];
        }
        $this->assertSame(['One', 'Two'], array_column($expectedTags, 'Title'));
        $this->assertSame($expectedTags, $selected);
        $this->assertTrue($tagPicker['create']);
        $this->assertSame('ApiMultiPicker', $this->field($answer, 'Viewers')['component']);
        $viewers = $this->pickerOf($answer, 'Viewers');
        $this->assertSame('list', $viewers['kind']);
        $this->assertTrue($viewers['multiple']);
        $this->assertSame($groups, $viewers['list']);
        $this->assertSame(['record' => $address, 'relation' => 'Viewers'], $viewers['context']);
        $this->assertSame([['ID' => (int) $record->Viewers()->first()->ID, 'Title' => 'Kinds viewers']], $viewers['selected']);
    }

    public static function provideTagPickerHasNoOptionKeysOfItsOwnAndCreateFollowsTheUser(): array
    {
        return [
            'administrator' => ['role' => 'administrator', 'canCreate' => true],
            'editor' => ['role' => 'editor', 'canCreate' => false],
        ];
    }

    #[DataProvider('provideTagPickerHasNoOptionKeysOfItsOwnAndCreateFollowsTheUser')]
    public function testTagPickerHasNoOptionKeysOfItsOwnAndCreateFollowsTheUser(string $role, bool $canCreate): void
    {
        $this->actAs($role);
        $record = $this->createFullRecord();
        $url = 'admin/api/kinds-test/records/' . $record->ID;
        $recordBody = $this->readRecord($url);
        $answer = $this->readSchema($url . '/schema');
        $field = $this->field($answer, 'Tags');
        $this->assertSame('ApiMultiPicker', $field['component']);
        $this->assertArrayNotHasKey('optionUrl', $field);
        $state = $this->dataEntry($answer, 'Tags');
        foreach (['options', 'optionUrl', 'creatable', 'value'] as $key) {
            $this->assertArrayNotHasKey($key, $field['data']);
        }
        foreach (['options', 'optionUrl', 'creatable'] as $key) {
            $this->assertArrayNotHasKey($key, $state['data'] ?? []);
        }
        $this->assertContainsOnly('int', $state['value']);
        $this->assertCount(2, $state['value']);
        $this->assertSame($recordBody['Tags'], $state['value']);
        $this->assertSame($canCreate, $field['data']['picker']['create'] ?? false);
    }

    public function testListPickerSelectedIsAnEmptyListOnARecordThatLinksNothing(): void
    {
        $this->actAs('administrator');
        $record = $this->createEmptyRecord();
        $response = $this->apiGet('admin/api/kinds-test/records/' . $record->ID . '/schema', 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        foreach (['OwnerID', 'Tags', 'Viewers'] as $name) {
            $this->assertSame([], $this->field($answer, $name)['data']['picker']['selected']);
        }
        $this->assertStringContainsString('"selected":[]', (string) $response->getBody());
    }

    public function testListPickerInAVariantFormNamesTheVariantInItsContext(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema?variant=settings');
        $this->assertSame('ApiSinglePicker', $this->field($answer, 'OwnerID')['component']);
        $this->assertSame(
            ['record' => 'kinds-test/records/' . $record->ID, 'relation' => 'Owner', 'variant' => 'settings'],
            $this->pickerOf($answer, 'OwnerID')['context']
        );
    }

    public function testListPickerOnANewRecordNamesTheClassAndParentInItsContext(): void
    {
        $this->actAs('administrator');
        $answer = $this->readSchema('admin/api/kinds-test/records/new/schema');
        $this->assertSame('ApiSinglePicker', $this->field($answer, 'OwnerID')['component']);
        $owner = $this->pickerOf($answer, 'OwnerID');
        $this->assertSame(
            ['class' => KindsRecord::class, 'parent' => 0, 'record' => 'kinds-test/records/new', 'relation' => 'Owner'],
            $owner['context']
        );
        $this->assertSame([], $owner['selected']);
        $this->assertSame('ApiMultiPicker', $this->field($answer, 'Tags')['component']);
        $this->assertSame(
            ['class' => KindsRecord::class, 'parent' => 0, 'record' => 'kinds-test/records/new', 'relation' => 'Tags'],
            $this->pickerOf($answer, 'Tags')['context']
        );
    }

    public function testListPickerOnASingletonNamesTheResourceWithNoID(): void
    {
        $singleton = KindsSingleton::current();
        $solo = KindsTag::create(['Title' => 'Solo']);
        $solo->write();
        $singleton->Tags()->add($solo);
        $this->actAs('administrator');
        $answer = $this->readSchema('admin/api/kinds-test/singleton/schema');
        $this->assertSame('ApiMultiPicker', $this->field($answer, 'Tags')['component']);
        $picker = $this->pickerOf($answer, 'Tags');
        $this->assertSame(['record' => 'kinds-test/singleton', 'relation' => 'Tags'], $picker['context']);
        $this->assertSame([['ID' => (int) $solo->ID, 'Title' => 'Solo']], $picker['selected']);
    }

    public function testPickerWhoseTargetIsNotServedOrContextOnlyKeepsItsComponent(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $note = $this->field($answer, 'NoteID');
        $this->assertSame('SearchableDropdownField', $note['component']);
        $this->assertArrayNotHasKey('picker', $note['data']);
        $secret = $this->field($answer, 'SecretTags');
        $this->assertSame('TagField', $secret['component']);
        $this->assertArrayNotHasKey('picker', $secret['data']);
    }

    public function testTreeOfGroupsKeepsItsOwnComponentWhenGroupsAreNotServed(): void
    {
        $this->serveClasses(false);
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $viewers = $this->field($answer, 'Viewers');
        $this->assertSame('TreeDropdownField', $viewers['component']);
        $this->assertArrayNotHasKey('picker', $viewers['data']);
    }

    public function testUnsupportedFieldResolvesToTheShippedUnsupportedFieldFile(): void
    {
        $this->actAs('administrator');
        $this->expectLegacyWarnings();
        $record = $this->createLegacyRecord();
        $answer = $this->readSchema('admin/api/kinds-test/legacy-records/' . $record->ID . '/schema');
        $pattern = '#^' . preg_quote(
            Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/fields/UnsupportedField.js',
            '#'
        ) . '(\?h=[0-9a-f]{12})?$#';
        $this->assertMatchesRegularExpression($pattern, $this->field($answer, 'Legacy')['componentFile']);
        $this->assertMatchesRegularExpression($pattern, $this->field($answer, 'Archived')['componentFile']);
        $textPattern = '#^' . preg_quote(
            Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/fields/TextField.js',
            '#'
        ) . '(\?h=[0-9a-f]{12})?$#';
        $this->assertMatchesRegularExpression($textPattern, $this->field($answer, 'Title')['componentFile'] ?? '');
        $metaKeys = array_keys($answer['meta']);
        sort($metaKeys);
        $this->assertSame(['extensions', 'slots', 'warnings'], $metaKeys);
    }

    public function testRelationsEntryReplacesTheRelationGridComponentFile(): void
    {
        $base = Director::baseURL() . 'admin/api/kinds-test/records/';
        $resources = Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/Api/SchemaFieldKindsTest/';
        Config::modify()->set(ComponentRegistry::class, KindsRecord::class, [
            'relations' => [
                'LineItems' => 'silverstripe/admin:tests/php/Api/SchemaFieldKindsTest/line-items-editor.js',
                'Tags' => 'silverstripe/admin:tests/php/Api/SchemaFieldKindsTest/tags-editor.js',
            ],
        ]);
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $answer = $this->readSchema('admin/api/kinds-test/records/' . $record->ID . '/schema');
        $lineItems = $this->field($answer, 'LineItems');
        $this->assertSame($resources . 'line-items-editor.js', $lineItems['componentFile']);
        $this->assertSame('RelationGrid', $lineItems['component']);
        $this->assertSame(RelationGridField::class, $lineItems['fieldClass']);
        $relation = $this->relationOf($answer, 'LineItems');
        $this->assertSame('LineItems', $relation['name']);
        $this->assertSame('has_many', $relation['kind']);
        $this->assertSame($base . $record->ID . '/line-items', $relation['list']);
        $this->assertSame('kinds-test/items', $relation['resource']);
        $this->assertSame('RecordID', $relation['foreignKey']);
        $linkedFile = $this->field($answer, 'LinkedTags')['componentFile'];
        $this->assertNotSame($resources . 'line-items-editor.js', $linkedFile);
        $this->assertStringContainsString('/client/dist/esm/fields/RelationGrid.js', $linkedFile);
        $tags = $this->field($answer, 'Tags');
        $this->assertNotSame($resources . 'tags-editor.js', $tags['componentFile'] ?? null);
    }
}
