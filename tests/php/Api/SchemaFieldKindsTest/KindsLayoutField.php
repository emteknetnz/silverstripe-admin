<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest;

use SilverStripe\Forms\FormField;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

class KindsLayoutField extends FormField
{
    public function hasData()
    {
        return false;
    }

    public function getApiLayoutEntry(?Member $member): array
    {
        return Permission::checkMember($member, 'ADMIN') ? ['area' => 5] : [];
    }
}
