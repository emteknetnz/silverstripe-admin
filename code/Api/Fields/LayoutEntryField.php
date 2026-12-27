<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Fields;

use SilverStripe\Forms\FormField;

/**
 * Stands in for a form field that names a layout entry through getApiLayoutEntry(). It holds no value of the record
 * and carries the layout in data.layout.
 */
class LayoutEntryField extends FormField
{
    protected $schemaDataType = FormField::SCHEMA_DATA_TYPE_STRUCTURAL;

    private array $layout = [];

    public static function createFrom(FormField $field, array $layout): static
    {
        $entry = new static($field->getName(), $field->Title());
        $entry->layout = $layout;
        // The registry gives the entry the component and the slots of the form field it stands in for
        $entry->setRegistryClass($field->getRegistryClass());
        return $entry;
    }

    public function hasData()
    {
        return false;
    }

    public function getSchemaDataDefaults()
    {
        $data = parent::getSchemaDataDefaults();
        $data['data']['layout'] = $this->layout;
        return $data;
    }

    /**
     * A read-only form keeps the entry as it is
     */
    public function performReadonlyTransformation()
    {
        return clone $this;
    }
}
