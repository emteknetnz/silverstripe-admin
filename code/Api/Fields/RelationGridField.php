<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Fields;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Relations\RelationResolver;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\ORM\DataObject;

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
        $childClass = $childEntry->getClassName();
        $canEdit = $context->canEdit();
        $columns = [];
        foreach ($childClass::singleton()->summaryFields() as $column => $title) {
            $columns[] = [
                'name' => $column,
                'title' => $title,
                'sortable' => (bool) DataObject::getSchema()->fieldSpec($childClass, $column),
            ];
        }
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
            'columns' => $columns,
            'sort' => $sort,
            'canCreate' => $canEdit && $resolver->listChildTypes($context, $name, $childEntry) !== [],
            'canLink' => $canEdit && $parentEntry->canRelationLinkExisting($name, $isManyMany),
            // A has_many has no unlink route, so its removal is always a delete
            'remove' => $isManyMany ? $parentEntry->getRelationRemove($name, 'unlink') : 'delete',
            'readOnly' => !$canEdit,
            'bulk' => ['remove'],
        ];
        return $field;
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
        $field->relation['canCreate'] = false;
        $field->relation['canLink'] = false;
        return $field;
    }
}
