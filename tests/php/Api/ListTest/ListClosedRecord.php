<?php

namespace SilverStripe\Admin\Tests\Api\ListTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class ListClosedRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ListClosedRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }
}
