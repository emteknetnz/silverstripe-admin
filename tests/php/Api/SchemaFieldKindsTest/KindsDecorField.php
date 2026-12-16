<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest;

use SilverStripe\Forms\FormField;

class KindsDecorField extends FormField
{
    public function hasData()
    {
        return false;
    }
}
