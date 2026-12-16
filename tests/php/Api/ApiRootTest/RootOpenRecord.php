<?php

namespace SilverStripe\Admin\Tests\Api\ApiRootTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class RootOpenRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'RootOpenRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
    ];

    private static array $summary_fields = ['Title', 'Code'];

    private static array $field_labels = [
        'Title' => 'Headline & teaser',
        'Code' => 'Reference code',
    ];

    public function canView($member = null)
    {
        return true;
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'ADMIN');
    }
}
