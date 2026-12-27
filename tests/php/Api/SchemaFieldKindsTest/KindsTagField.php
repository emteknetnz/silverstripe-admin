<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\ListboxField;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObjectInterface;

/**
 * Stands in for the tag field, whose own option keys the picker drops
 */
class KindsTagField extends ListboxField implements TestOnly
{
    protected $schemaComponent = 'TagField';

    private DataList $optionSource;

    public function __construct(string $name, ?string $title, DataList $source)
    {
        $this->optionSource = $source;
        parent::__construct($name, $title, $source->map('ID', 'Title'));
    }

    public function getOptionSource(): DataList
    {
        return $this->optionSource;
    }

    public function saveApiIDs(DataObjectInterface $record, array $ids): void
    {
        $name = $this->getName();
        $record->$name()->setByIDList($ids);
    }

    public function getSchemaDataDefaults()
    {
        $data = parent::getSchemaDataDefaults();
        $data['options'] = [];
        foreach ($this->optionSource as $option) {
            $data['options'][] = ['value' => $option->ID, 'title' => $option->Title];
        }
        $data['creatable'] = true;
        $data['value'] = array_values(array_map(fn ($option) => $option['title'] ?? '', $data['value'] ?? []));
        return $data;
    }

    public function getSchemaStateDefaults()
    {
        $data = parent::getSchemaStateDefaults();
        $data['options'] = [];
        foreach ($this->optionSource as $option) {
            $data['options'][] = ['value' => $option->ID, 'title' => $option->Title];
        }
        $data['creatable'] = true;
        return $data;
    }
}
