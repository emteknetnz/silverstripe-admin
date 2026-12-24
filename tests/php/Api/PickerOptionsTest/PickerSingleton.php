<?php

namespace SilverStripe\Admin\Tests\Api\PickerOptionsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\DropdownField;
use SilverStripe\Forms\FieldList;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class PickerSingleton extends DataObject implements TestOnly
{
    private static string $table_name = 'PickerSingleton';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Other' => PickerTarget::class,
        'Stranger' => PickerStranger::class,
    ];

    public static function current(): PickerSingleton
    {
        $record = PickerSingleton::get()->first();
        if (!$record) {
            $record = PickerSingleton::create();
            $record->write();
        }
        return $record;
    }

    public function getCMSFields()
    {
        return FieldList::create(
            DropdownField::create('OtherID', 'Other', PickerTarget::get()->filter('IsActive', true)->map()),
            DropdownField::create('StrangerID', 'Stranger', PickerStranger::get()->map())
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

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
