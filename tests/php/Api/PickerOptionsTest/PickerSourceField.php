<?php

namespace SilverStripe\Admin\Tests\Api\PickerOptionsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FormField;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObjectInterface;

/**
 * A field named after its has_one that offers its own candidate source
 */
class PickerSourceField extends FormField implements TestOnly
{
    public function getOptionSource(): DataList
    {
        return PickerTarget::get()->filter('Title', ['Beta', 'Gamma']);
    }

    public function saveInto(DataObjectInterface $record)
    {
        $name = $this->getName() . 'ID';
        $record->$name = (int) $this->value;
    }

    public function hasData()
    {
        return true;
    }
}
