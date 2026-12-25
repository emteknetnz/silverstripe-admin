<?php

namespace SilverStripe\Admin\Tests\Api\PickerOptionsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class PickerTarget extends DataObject implements TestOnly
{
    private static string $table_name = 'PickerTarget';

    private static array $db = [
        'Title' => 'Varchar',
        'IsActive' => 'Boolean',
    ];

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }
}
