<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Fields;

use LogicException;
use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Relations\RelationResolver;
use SilverStripe\Admin\Api\Relations\RelationWriter;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DataObjectSchema;
use SilverStripe\Versioned\Versioned;

/**
 * Stands in for a GridField over a has_many or many_many of the record. It holds no value and carries the relation
 * contract, data.relation, which one generic client list reads and writes through the relation routes.
 */
class RelationGridField extends FormField
{
    protected $schemaDataType = FormField::SCHEMA_DATA_TYPE_STRUCTURAL;

    protected $schemaComponent = 'RelationGrid';

    private array $relation = [];

    public static function createFrom(GridField $grid, ApiContext $context, ServedClass $childEntry, string $kind): static
    {
        $record = $context->getRecord();
        $parentEntry = $context->getEntry();
        $name = $grid->getName();
        $resolver = RelationResolver::singleton();
        $canEdit = $context->canEdit();
        $isManyMany = $kind === 'many_many';
        $sort = $isManyMany ? ($parentEntry->getRelationSort($name) ?: null) : $childEntry->getExplicitSort();
        $title = $grid->Title() ?: $record->fieldLabel($name);
        $field = new static($name, $title);
        $field->relation = [
            'name' => $name,
            'title' => $title,
            'kind' => $kind,
            'list' => $parentEntry->getRecordLink($record) . '/' . $resolver->createSegment($name),
            'resource' => $childEntry->getAddress(),
            'columns' => $childEntry->createColumns(),
            'sort' => $sort,
            'canCreate' => $canEdit && $resolver->listChildTypes($context, $name, $childEntry) !== [],
            'canLink' => $canEdit && $parentEntry->canRelationLinkExisting($name, $isManyMany),
            // A has_many has no unlink route, so its removal is always a delete
            'remove' => $isManyMany ? $parentEntry->getRelationRemove($name, 'unlink') : 'delete',
            'readOnly' => !$canEdit,
            'bulk' => ['remove'],
            'extensions' => ComponentRegistry::singleton()->resolveExtensions($childEntry->getClassName()),
            'editable' => $canEdit ? RelationGridField::createEditable($parentEntry, $childEntry, $name) : [],
            'foreignKey' => RelationWriter::singleton()->findForeignKeys($record, $name)[0] ?? null,
            'versioned' => $childEntry->getClassName()::has_extension(Versioned::class),
        ];
        return $field;
    }

    /**
     * The columns a user edits in the rows, each with the input its db type gives
     *
     * @return array<int, array{name: string, input: string}>
     */
    private static function createEditable(ServedClass $parentEntry, ServedClass $childEntry, string $relation): array
    {
        $class = $childEntry->getClassName();
        $schema = DataObject::getSchema();
        $listFields = $childEntry->getListFields();
        $editable = [];
        foreach ($parentEntry->getEditableColumns($relation) as $key) {
            $spec = $schema->fieldSpec($class, $key, DataObjectSchema::DB_ONLY);
            if ($spec === null || !in_array($key, $listFields, true)) {
                throw new LogicException(
                    "editable_columns of the relation $relation holds $key, which is not a list key and a db field of $class"
                );
            }
            $type = strtolower(basename(str_replace('\\', '/', strstr($spec . '(', '(', true))));
            $input = match (true) {
                $type === 'boolean' => 'checkbox',
                in_array($type, ['int', 'float', 'double', 'decimal', 'currency', 'percentage'], true) => 'number',
                default => 'text',
            };
            $editable[] = ['name' => $key, 'input' => $input];
        }
        return $editable;
    }

    public function hasData()
    {
        return false;
    }

    public function getSchemaDataDefaults()
    {
        $data = parent::getSchemaDataDefaults();
        $data['data']['relation'] = $this->relation;
        return $data;
    }

    /**
     * A read-only copy of itself, so a form made read-only keeps the grid and its rows
     */
    public function performReadonlyTransformation()
    {
        $field = clone $this;
        $field->readonly = true;
        $field->relation['readOnly'] = true;
        $field->relation['editable'] = [];
        $field->relation['canCreate'] = false;
        $field->relation['canLink'] = false;
        return $field;
    }
}
