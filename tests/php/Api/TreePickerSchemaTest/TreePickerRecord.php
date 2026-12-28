<?php

namespace SilverStripe\Admin\Tests\Api\TreePickerSchemaTest;

use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\Forms\TreeDropdownField;
use SilverStripe\Forms\TreeMultiselectField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Group;
use SilverStripe\Security\Permission;

/**
 * @method SiteTree Linked()
 * @method SiteTree Related()
 * @method ManyManyList<SiteTree> LinkedPages()
 * @method ManyManyList<Group> Viewers()
 */
class TreePickerRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'TreePickerRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Linked' => SiteTree::class,
        'Related' => SiteTree::class,
    ];

    private static array $many_many = [
        'LinkedPages' => SiteTree::class,
        'Viewers' => Group::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            TreeDropdownField::create('LinkedID', 'Linked page', SiteTree::class),
            TreeMultiselectField::create('LinkedPages', 'Linked pages', SiteTree::class)
        );
    }

    public function getSettingsFields(): FieldList
    {
        return FieldList::create(
            TreeDropdownField::create('Related', 'Related page', SiteTree::class),
            TreeMultiselectField::create('Viewers', 'Viewers', Group::class)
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
}
