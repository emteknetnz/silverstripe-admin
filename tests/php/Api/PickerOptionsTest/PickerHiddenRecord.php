<?php

namespace SilverStripe\Admin\Tests\Api\PickerOptionsTest;

use SilverStripe\ORM\HiddenClass;

class PickerHiddenRecord extends PickerRecord implements HiddenClass
{
    private static string $table_name = 'PickerHiddenRecord';
}
