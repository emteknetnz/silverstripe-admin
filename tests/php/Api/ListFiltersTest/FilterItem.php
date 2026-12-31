<?php

namespace SilverStripe\Admin\Tests\Api\ListFiltersTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\Hierarchy\Hierarchy;
use SilverStripe\Security\Permission;

/**
 * @method FilterHolder Holder()
 */
class FilterItem extends DataObject implements TestOnly
{
    private static string $table_name = 'ListFiltersItem';

    private static array $extensions = [
        Hierarchy::class,
    ];

    private static array $db = [
        'Title' => 'Varchar',
        'Sort' => 'Int',
    ];

    private static array $has_one = [
        'Holder' => FilterHolder::class,
    ];

    private static array $summary_fields = [
        'Title',
    ];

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
