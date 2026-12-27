<?php

namespace SilverStripe\Admin\Tests\Api\WriteTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FileHandleField;
use SilverStripe\Forms\FormField;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DataObjectInterface;

/**
 * Stands in for the CMS 6 upload field, which admin does not require
 */
class WriteUploadField extends FormField implements FileHandleField, TestOnly
{
    protected $schemaDataType = FormField::SCHEMA_DATA_TYPE_CUSTOM;

    protected $schemaComponent = 'UploadField';

    public function setValue($value, $data = null)
    {
        if ($value instanceof DataObject) {
            $value = $value->ID;
        }
        if (is_array($value)) {
            $value = $value['Files'][0] ?? 0;
        }
        $this->value = $value ? (int) $value : 0;
        return $this;
    }

    public function saveInto(DataObjectInterface $record)
    {
        $name = $this->getName() . 'ID';
        $record->$name = $this->value;
    }

    public function getSchemaStateDefaults()
    {
        $state = parent::getSchemaStateDefaults();
        $state['value'] = ['Files' => $this->value ? [$this->value] : []];
        return $state;
    }

    public function getOptionSource(): DataList
    {
        return WriteFile::get();
    }

    public function hasData()
    {
        return true;
    }

    public function getFolderName()
    {
        return '';
    }

    public function setFolderName($folderName)
    {
        return $this;
    }

    public function setAllowedExtensions($rules)
    {
        return $this;
    }

    public function getAllowedExtensions()
    {
        return [];
    }

    public function setAllowedFileCategories($category)
    {
        return $this;
    }
}
