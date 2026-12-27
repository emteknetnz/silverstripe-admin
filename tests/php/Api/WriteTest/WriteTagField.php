<?php

namespace SilverStripe\Admin\Tests\Api\WriteTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\ListboxField;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObjectInterface;

/**
 * Stands in for the tag field, whose saveInto() creates a record for each value
 */
class WriteTagField extends ListboxField implements TestOnly
{
    protected $schemaComponent = 'TagField';

    public function __construct(string $name, ?string $title, DataList $source)
    {
        parent::__construct($name, $title, $source->map('ID', 'Title'));
    }

    public function saveApiIDs(DataObjectInterface $record, array $ids): void
    {
        $name = $this->getName();
        $record->$name()->setByIDList($ids);
    }

    public function saveInto(DataObjectInterface $record)
    {
        $name = $this->getName();
        foreach ((array) $this->value as $title) {
            $label = WriteLabel::create(['Title' => (string) $title]);
            $label->write();
            $record->$name()->add($label);
        }
    }
}
