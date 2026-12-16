<?php

namespace SilverStripe\Admin\Tests\Api\PickerOptionsTest;

class PickerSubRecord extends PickerRecord
{
    private static string $table_name = 'PickerSubRecord';

    public function getCMSFields()
    {
        $fields = parent::getCMSFields();
        $fields->removeByName('StrangerID');
        return $fields;
    }
}
