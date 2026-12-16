<?php

namespace SilverStripe\Admin\Tests\Api\ListTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class ListRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ListRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
        'Notes' => 'Varchar',
        'Rank' => 'Int',
        'IsActive' => 'Boolean',
        'Password' => 'Varchar',
        'Secret' => 'Varchar',
    ];

    private static array $summary_fields = [
        'Title',
        'Code',
        'Rank',
    ];

    private static array $hidden_fields = [
        'Secret',
    ];

    public function getShout(): string
    {
        return strtoupper((string) $this->Title);
    }

    public function canView($member = null)
    {
        return !str_starts_with((string) $this->Title, 'Hidden');
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canDelete($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'ADMIN');
    }
}
