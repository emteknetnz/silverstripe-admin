<?php

namespace SilverStripe\Admin\Tests\Api\SchemaTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FormField;
use SilverStripe\ORM\DataObject;

/**
 * Stands in for the CMS 6 upload field, which admin does not require
 */
class SchemaUploadField extends FormField implements TestOnly
{
    protected $schemaDataType = FormField::SCHEMA_DATA_TYPE_CUSTOM;

    protected $schemaComponent = 'UploadField';

    public function setValue($value, $data = null)
    {
        if ($value instanceof DataObject) {
            $value = $value->ID;
        }
        $this->value = $value ? (int) $value : 0;
        return $this;
    }

    public function getSchemaStateDefaults()
    {
        $state = parent::getSchemaStateDefaults();
        $state['value'] = ['Files' => $this->value ? [$this->value] : []];
        return $state;
    }

    public function hasData()
    {
        return true;
    }
}
