<?php

namespace SilverStripe\Admin\Tests\Api\ApiRootTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class RootHiddenRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'RootHiddenRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canCreate($member = null, $context = [])
    {
        return true;
    }
}
