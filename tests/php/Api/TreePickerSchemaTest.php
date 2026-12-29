<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Fields\ApiTreePicker;
use SilverStripe\Admin\Api\Forms\ServedSchemaFactory;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\Api\TreePickerSchemaTest\TreePickerRecord;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\Controller;
use SilverStripe\Core\Config\Config;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\TreeMultiselectField;
use SilverStripe\Security\Group;

class TreePickerSchemaTest extends PageApiTestCase
{
    private const RECORDS = 'admin/api/tree-picker-test/records';

    private const PAGE_LIST = '/admin/api/cms/pages';

    protected static $extra_dataobjects = [
        TreePickerRecord::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $served = array_values(array_filter(
            Config::inst()->get(ResourceRegistry::class, 'served_classes'),
            fn (array $entry) => $entry['class'] !== Group::class
        ));
        $served[] = [
            'class' => TreePickerRecord::class,
            'module' => 'tree-picker-test',
            'name' => 'records',
            'variants' => ['settings' => ['method' => 'getSettingsFields']],
        ];
        // Groups are a hierarchy here, so only the exception for groups keeps their field a list picker
        $served[] = [
            'class' => Group::class,
            'module' => 'framework',
            'name' => 'groups',
            'hierarchy' => true,
            'group' => 'ParentID',
        ];
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $served);
    }

    private function createRecord(array $data = []): TreePickerRecord
    {
        $record = TreePickerRecord::create(['Title' => 'Tree picker record'] + $data);
        $record->write();
        return $record;
    }

    private function readSchema(int|string $id, string $query = ''): array
    {
        $response = $this->apiGet(TreePickerSchemaTest::RECORDS . "/$id/schema$query", 'form-schema');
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

    private function field(array $answer, string $name): array
    {
        $fields = array_values(array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => $field['name'] === $name && ($field['schemaType'] ?? '') !== 'Structural'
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

    private function assertTreePicker(array $field, bool $multiple, array $selected, array $extra = []): void
    {
        $this->assertSame('ApiTreePicker', $field['component']);
        $this->assertSame(ComponentRegistry::singleton()->resolveClass(ApiTreePicker::class), $field['componentFile']);
        $picker = $field['data']['picker'];
        ksort($picker);
        $expected = [
            'kind' => 'tree',
            'list' => TreePickerSchemaTest::PAGE_LIST,
            'multiple' => $multiple,
            'selected' => $selected,
        ] + $extra;
        ksort($expected);
        $this->assertSame($expected, $picker);
    }

    /**
     * @param SiteTree[] $pages
     * @return array<array{ID: int, Title: string}>
     */
    private function selectedOf(array $pages): array
    {
        return array_map(fn (SiteTree $page) => ['ID' => (int) $page->ID, 'Title' => $page->Title], $pages);
    }

    public static function provideSingleTreeFieldIsATreePickerUnderItsApiKey(): array
    {
        return [
            'content form empty' => [
                'variant' => '',
                'name' => 'LinkedID',
                'isFilled' => false,
            ],
            'content form filled' => [
                'variant' => '',
                'name' => 'LinkedID',
                'isFilled' => true,
            ],
            'settings variant empty' => [
                'variant' => 'settings',
                'name' => 'RelatedID',
                'isFilled' => false,
            ],
            'settings variant filled' => [
                'variant' => 'settings',
                'name' => 'RelatedID',
                'isFilled' => true,
            ],
        ];
    }

    #[DataProvider('provideSingleTreeFieldIsATreePickerUnderItsApiKey')]
    public function testSingleTreeFieldIsATreePickerUnderItsApiKey(string $variant, string $name, bool $isFilled): void
    {
        $page = $this->createPage('First page');
        $record = $this->createRecord($isFilled ? [$name => $page->ID] : []);
        $this->actAs('editor');
        $answer = $this->readSchema($record->ID, $variant ? "?variant=$variant" : '');
        $field = $this->field($answer, $name);
        $this->assertTreePicker($field, false, $isFilled ? $this->selectedOf([$page]) : []);
        $this->assertFalse($field['readOnly']);
        $this->assertSame($isFilled ? (int) $page->ID : 0, $this->stateEntry($answer, $name)['value']);
        if ($variant === 'settings') {
            $this->assertNotContains('Related', array_column($this->walkFields($answer['schema']['fields']), 'name'));
        }
    }

    public static function provideTreeMultiSelectIsAMultipleTreePicker(): array
    {
        return [
            'no linked page' => [
                'isFilled' => false,
            ],
            'two linked pages' => [
                'isFilled' => true,
            ],
        ];
    }

    #[DataProvider('provideTreeMultiSelectIsAMultipleTreePicker')]
    public function testTreeMultiSelectIsAMultipleTreePicker(bool $isFilled): void
    {
        $pages = [$this->createPage('First page'), $this->createPage('Second page')];
        $record = $this->createRecord();
        $linked = $isFilled ? $pages : [];
        foreach ($linked as $page) {
            $record->LinkedPages()->add($page);
        }
        $this->actAs('editor');
        $answer = $this->readSchema($record->ID);
        $this->assertTreePicker($this->field($answer, 'LinkedPages'), true, $this->selectedOf($linked));
        $this->assertSame(array_column($this->selectedOf($linked), 'ID'), $this->stateEntry($answer, 'LinkedPages')['value']);
    }

    public function testNewRecordServesBothTreePickersEmpty(): void
    {
        $this->actAs('editor');
        $answer = $this->readSchema('new');
        foreach (['LinkedID', 'LinkedPages'] as $name) {
            $field = $this->field($answer, $name);
            $this->assertSame('ApiTreePicker', $field['component']);
            $this->assertSame([], $field['data']['picker']['selected']);
        }
        $this->assertSame(0, $this->stateEntry($answer, 'LinkedID')['value']);
        $this->assertSame([], $this->stateEntry($answer, 'LinkedPages')['value']);
    }

    public function testPageTheUserCannotViewIsLeftOutOfSelectedAndStaysInTheValue(): void
    {
        $open = $this->createPage('Open page');
        $hidden = $this->createHiddenPage('Hidden page');
        $record = $this->createRecord(['LinkedID' => $hidden->ID]);
        $record->LinkedPages()->add($open);
        $record->LinkedPages()->add($hidden);
        $this->actAs('editor');
        $this->assertFalse($hidden->canView());
        $answer = $this->readSchema($record->ID);
        $this->assertSame([], $this->field($answer, 'LinkedID')['data']['picker']['selected']);
        $this->assertSame((int) $hidden->ID, $this->stateEntry($answer, 'LinkedID')['value']);
        $multiple = $this->field($answer, 'LinkedPages');
        $this->assertSame($this->selectedOf([$open]), $multiple['data']['picker']['selected']);
        $this->assertSame([(int) $open->ID, (int) $hidden->ID], $this->stateEntry($answer, 'LinkedPages')['value']);
    }

    public function testSettingsParentIDOfAPageIsATreePickerOfTheMove(): void
    {
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID);
        $this->actAs('editor');
        $response = $this->apiGet($this->pageUrl($child, '/schema?variant=settings'), 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $field = $this->field($answer, 'ParentID');
        $this->assertTreePicker($field, false, $this->selectedOf([$parent]), ['operation' => 'move']);
        $this->assertFalse($field['readOnly']);
        $this->assertSame((int) $parent->ID, $this->stateEntry($answer, 'ParentID')['value']);
    }

    private function createRecordlessSchema(TreeMultiselectField $field): array
    {
        $form = Form::create(Controller::create(), 'ApiForm_pages_new', FieldList::create($field), FieldList::create());
        $form->disableSecurityToken();
        $form->setFormAction('admin/api/cms/pages');
        // Encoded as the answer is sent, so empty objects read as arrays
        return json_decode(json_encode(ServedSchemaFactory::singleton()->createFilterSchema($form)), true);
    }

    public static function provideFormWithNoRecordServesAMultipleTreePicker(): array
    {
        return [
            'value not set' => [
                'isSet' => false,
            ],
            'value set with string IDs' => [
                'isSet' => true,
            ],
        ];
    }

    #[DataProvider('provideFormWithNoRecordServesAMultipleTreePicker')]
    public function testFormWithNoRecordServesAMultipleTreePicker(bool $isSet): void
    {
        $pages = [$this->createPage('First page'), $this->createPage('Second page')];
        $this->actAs('editor');
        $field = TreeMultiselectField::create('Pages', 'Pages', SiteTree::class);
        if ($isSet) {
            $field->setValue(array_map(fn (SiteTree $page) => (string) $page->ID, $pages));
        }
        $answer = $this->createRecordlessSchema($field);
        $expected = $isSet ? $this->selectedOf($pages) : [];
        $this->assertTreePicker($this->field($answer, 'Pages'), true, $expected);
        $this->assertSame(array_column($expected, 'ID'), $this->stateEntry($answer, 'Pages')['value']);
    }

    public function testReadOnlyMultipleTreePickerStaysATreePicker(): void
    {
        $page = $this->createPage('First page');
        $record = $this->createRecord();
        $record->LinkedPages()->add($page);
        $this->actAs('viewer');
        $answer = $this->readSchema($record->ID);
        $field = $this->field($answer, 'LinkedPages');
        $this->assertTreePicker($field, true, $this->selectedOf([$page]));
        $this->assertTrue($field['readOnly']);
        $this->assertSame([(int) $page->ID], $this->stateEntry($answer, 'LinkedPages')['value']);
    }

    public function testTreeOfGroupsIsStillAListPicker(): void
    {
        $group = Group::create(['Title' => 'Picker viewers']);
        $group->write();
        $record = $this->createRecord();
        $record->Viewers()->add($group);
        $this->actAs('editor');
        $answer = $this->readSchema($record->ID, '?variant=settings');
        $field = $this->field($answer, 'Viewers');
        $this->assertSame('ApiMultiPicker', $field['component']);
        $picker = $field['data']['picker'];
        $this->assertSame('list', $picker['kind']);
        $this->assertTrue($picker['multiple']);
        $context = $picker['context'];
        ksort($context);
        $this->assertSame(
            ['record' => 'tree-picker-test/records/' . $record->ID, 'relation' => 'Viewers', 'variant' => 'settings'],
            $context
        );
        $this->assertSame([['ID' => (int) $group->ID, 'Title' => 'Picker viewers']], $picker['selected']);
        $this->assertSame([(int) $group->ID], $this->stateEntry($answer, 'Viewers')['value']);
    }

    public function testTreeOfGroupsInAFormWithNoRecordIsNotATreePicker(): void
    {
        $this->actAs('editor');
        $answer = $this->createRecordlessSchema(TreeMultiselectField::create('Viewers', 'Viewers', Group::class));
        $field = $this->field($answer, 'Viewers');
        $this->assertSame('TreeDropdownField', $field['component']);
        $this->assertArrayNotHasKey('picker', $field['data']);
    }

    public static function providePatchWithAListOfIDsSavesTheRelation(): array
    {
        return [
            'second and third page' => [
                'positions' => [1, 2],
            ],
            'empty list' => [
                'positions' => [],
            ],
        ];
    }

    #[DataProvider('providePatchWithAListOfIDsSavesTheRelation')]
    public function testPatchWithAListOfIDsSavesTheRelation(array $positions): void
    {
        $pages = [$this->createPage('First page'), $this->createPage('Second page'), $this->createPage('Third page')];
        $record = $this->createRecord();
        $record->LinkedPages()->add($pages[0]);
        $ids = array_map(fn (int $position) => (int) $pages[$position]->ID, $positions);
        $this->actAs('editor');
        $response = $this->send('PATCH', TreePickerSchemaTest::RECORDS . '/' . $record->ID, ['LinkedPages' => $ids]);
        $this->assertStatus(200, $response);
        $this->assertSame($ids, $this->decode($response)['LinkedPages']);
        $stored = array_map('intval', TreePickerRecord::get()->byID($record->ID)->LinkedPages()->column('ID'));
        sort($stored);
        $this->assertSame($ids, $stored);
    }

    public static function providePatchWithAnIDSavesTheHasOne(): array
    {
        return [
            'second page' => [
                'isCleared' => false,
            ],
            'zero clears it' => [
                'isCleared' => true,
            ],
        ];
    }

    #[DataProvider('providePatchWithAnIDSavesTheHasOne')]
    public function testPatchWithAnIDSavesTheHasOne(bool $isCleared): void
    {
        $first = $this->createPage('First page');
        $second = $this->createPage('Second page');
        $record = $this->createRecord(['LinkedID' => $first->ID]);
        $id = $isCleared ? 0 : (int) $second->ID;
        $this->actAs('editor');
        $response = $this->send('PATCH', TreePickerSchemaTest::RECORDS . '/' . $record->ID, ['LinkedID' => $id]);
        $this->assertStatus(200, $response);
        $this->assertSame($id, $this->decode($response)['LinkedID']);
        $this->assertSame($id, (int) TreePickerRecord::get()->byID($record->ID)->LinkedID);
    }
}
