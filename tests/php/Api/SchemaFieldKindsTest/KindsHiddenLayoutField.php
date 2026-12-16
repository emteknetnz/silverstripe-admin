<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest;

use SilverStripe\Forms\FormField;
use SilverStripe\Security\Member;

class KindsHiddenLayoutField extends FormField
{
    public function hasData()
    {
        return false;
    }

    public function getApiLayoutEntry(?Member $member): array
    {
        return [];
    }
}
