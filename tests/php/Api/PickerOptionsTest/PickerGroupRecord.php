<?php

namespace SilverStripe\Admin\Tests\Api\PickerOptionsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TreeDropdownField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Group;
use SilverStripe\Security\Permission;

class PickerGroupRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'PickerGroupRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Group' => Group::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TreeDropdownField::create('GroupID', 'Group', Group::class)
                ->setFilterFunction(fn (Group $group) => str_starts_with($group->Title, 'Picker'))
        );
    }

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
