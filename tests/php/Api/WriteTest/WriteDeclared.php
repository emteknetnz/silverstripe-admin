<?php

namespace SilverStripe\Admin\Tests\Api\WriteTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

class WriteDeclared extends DataObject implements TestOnly
{
    private static string $table_name = 'WriteDeclared';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
    ];

    public function getApiWritableFields(Member $member, string $variant = ''): array
    {
        return ['Code'];
    }

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
