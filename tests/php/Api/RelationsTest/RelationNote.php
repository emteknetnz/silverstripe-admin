<?php

namespace SilverStripe\Admin\Tests\Api\RelationsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class RelationNote extends DataObject implements TestOnly
{
    private static string $table_name = 'RelationNote';

    private static array $db = [
        'Title' => 'Varchar',
        'Sort' => 'Int',
    ];

    private static array $has_one = [
        'Parent' => RelationParent::class,
        'ClashParent' => RelationClashParent::class,
    ];

    public function canView($member = null)
    {
        return !str_starts_with((string) $this->Title, 'Hidden');
    }

    public function canEdit($member = null)
    {
        return !str_starts_with((string) $this->Title, 'Locked') && Permission::checkMember($member, 'ADMIN');
    }

    public function canDelete($member = null)
    {
        return !str_starts_with((string) $this->Title, 'Locked') && Permission::checkMember($member, 'ADMIN');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'ADMIN');
    }
}
