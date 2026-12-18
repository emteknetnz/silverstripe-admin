<?php

namespace SilverStripe\Admin\Tests\Contract\ShellFixturesTest;

use SilverStripe\Forms\FormField;
use SilverStripe\Security\Member;

class FieldsLayoutField extends FormField
{
    public function hasData()
    {
        return false;
    }

    public function getApiLayoutEntry(?Member $member): array
    {
        return ['area' => 5];
    }
}
