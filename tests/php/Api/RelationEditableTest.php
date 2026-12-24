<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Fields\RelationGridField;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\RelationEditableTest\EditableParent;
use SilverStripe\Admin\Tests\Api\RelationEditableTest\EditableRow;
use SilverStripe\Admin\Tests\Api\RelationEditableTest\EditableTag;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Core\Config\Config;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Security\Security;

class RelationEditableTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        EditableParent::class,
        EditableRow::class,
        EditableTag::class,
    ];

    private EditableParent $parent;

    protected function setUp(): void
    {
        parent::setUp();
        $this->serveClasses(['IsActive', 'Title', 'Price', 'Quantity', 'Notes']);
        $this->parent = EditableParent::create(['Title' => 'Parent']);
        $this->parent->write();
        EditableRow::create(['Title' => 'Row', 'ParentID' => $this->parent->ID])->write();
    }

    private function serveClasses(array $editableColumns): void
    {
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            [
                'class' => EditableParent::class,
                'module' => 'relation-editable-test',
                'name' => 'parents',
                'relations' => ['Rows' => ['editable_columns' => $editableColumns]],
            ],
            [
                'class' => EditableRow::class,
                'module' => 'relation-editable-test',
                'name' => 'rows',
                'list_fields' => ['Title', 'Price', 'Quantity', 'IsActive', 'Notes', 'Summary'],
            ],
            ['class' => EditableTag::class, 'module' => 'relation-editable-test', 'name' => 'tags'],
        ]);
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

    private function readRelation(string $name): array
    {
        $response = $this->apiGet('admin/api/relation-editable-test/parents/' . $this->parent->ID . '/schema', 'form-schema');
        $this->assertStatus(200, $response);
        $answer = json_decode((string) $response->getBody(), true);
        $fields = array_values(array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => $field['name'] === $name
        ));
        $this->assertCount(1, $fields);
        $this->assertSame('RelationGrid', $fields[0]['component']);
        return $fields[0]['data']['relation'];
    }

    private function createRowsField(): RelationGridField
    {
        $registry = ResourceRegistry::singleton();
        $context = ApiContext::create(
            Security::getCurrentUser(),
            $registry->findForClass(EditableParent::class),
            $this->parent,
            false
        );
        return RelationGridField::createFrom(
            GridField::create('Rows', 'Rows', $this->parent->Rows()),
            $context,
            $registry->findForClass(EditableRow::class),
            'has_many'
        );
    }

    public static function provideEditableListsTheConfiguredColumns(): array
    {
        return [
            'administrator' => [
                'role' => 'administrator',
            ],
            'editor' => [
                'role' => 'editor',
            ],
        ];
    }

    #[DataProvider('provideEditableListsTheConfiguredColumns')]
    public function testEditableListsTheConfiguredColumns(string $role): void
    {
        $this->actAs($role);
        $relation = $this->readRelation('Rows');
        $this->assertFalse($relation['readOnly']);
        $this->assertSame([
            ['name' => 'IsActive', 'input' => 'checkbox'],
            ['name' => 'Title', 'input' => 'text'],
            ['name' => 'Price', 'input' => 'number'],
            ['name' => 'Quantity', 'input' => 'number'],
            ['name' => 'Notes', 'input' => 'text'],
        ], $relation['editable']);
    }

    public function testRelationWithNoEditableColumnsHasAnEmptyEditable(): void
    {
        $this->actAs('administrator');
        $relation = $this->readRelation('Tags');
        $this->assertArrayHasKey('editable', $relation);
        $this->assertSame([], $relation['editable']);
    }

    public function testEditableIsEmptyForAUserWhoCannotEditTheParent(): void
    {
        $this->actAs('viewer');
        $relation = $this->readRelation('Rows');
        $this->assertTrue($relation['readOnly']);
        $this->assertArrayHasKey('editable', $relation);
        $this->assertSame([], $relation['editable']);
    }

    public function testReadonlyTransformationEmptiesEditableAndLeavesTheOriginalAlone(): void
    {
        $this->actAs('administrator');
        $field = $this->createRowsField();
        $readonly = $field->performReadonlyTransformation();
        $relation = $readonly->getSchemaDataDefaults()['data']['relation'];
        $this->assertTrue($relation['readOnly']);
        $this->assertSame([], $relation['editable']);
        $original = $field->getSchemaDataDefaults()['data']['relation']['editable'];
        $this->assertCount(5, $original);
        $this->assertSame(['name' => 'IsActive', 'input' => 'checkbox'], $original[0]);
    }

    public static function provideEditableColumnThatIsNotAListDbFieldThrows(): array
    {
        return [
            'a db field that is not a list key' => [
                'key' => 'Secret',
            ],
            'a list key that is a getter' => [
                'key' => 'Summary',
            ],
        ];
    }

    #[DataProvider('provideEditableColumnThatIsNotAListDbFieldThrows')]
    public function testEditableColumnThatIsNotAListDbFieldThrows(string $key): void
    {
        $this->serveClasses(['Title', $key]);
        $this->actAs('administrator');
        $this->expectException(LogicException::class);
        $this->expectExceptionMessageMatches('/(?=.*\bRows\b)(?=.*\b' . preg_quote($key, '/') . '\b)/s');
        $this->createRowsField();
    }
}
