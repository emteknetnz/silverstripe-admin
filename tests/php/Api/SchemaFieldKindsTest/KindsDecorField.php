<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FormField;

class KindsDecorField extends FormField implements TestOnly
{
    public function hasData()
    {
        return false;
    }
}
