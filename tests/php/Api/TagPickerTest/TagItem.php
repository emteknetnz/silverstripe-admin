<?php

namespace SilverStripe\Admin\Tests\Api\TagPickerTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

/**
 * @property string $Title
 */
class TagItem extends DataObject implements TestOnly
{
    private static string $table_name = 'TagPickerTest_TagItem';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canDelete($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'SITETREE_REORGANISE');
    }
}
