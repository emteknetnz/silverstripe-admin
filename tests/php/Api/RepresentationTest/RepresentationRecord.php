<?php

namespace SilverStripe\Admin\Tests\Api\RepresentationTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\DropdownField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\HTMLEditor\HTMLEditorField;
use SilverStripe\Forms\ListboxField;
use SilverStripe\Forms\MoneyField;
use SilverStripe\Forms\ReadonlyField;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @method ManyManyList<RepresentationTag> Tags()
 */
class RepresentationRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'RepresentationRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Body' => 'HTMLText',
        'Price' => 'Money',
        'Code' => 'Varchar',
        'Summary' => 'Varchar',
        'Internal' => 'Varchar',
    ];

    private static array $has_one = [
        'Other' => RepresentationOther::class,
    ];

    private static array $many_many = [
        'Tags' => RepresentationTag::class,
    ];

    private static array $extensions = [
        RepresentationMetaExtension::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            HTMLEditorField::create('Body'),
            MoneyField::create('Price'),
            ReadonlyField::create('Code'),
            DropdownField::create('OtherID', 'Other', RepresentationOther::get()->map()),
            ListboxField::create('Tags', 'Tags', RepresentationTag::get()->map())
        );
    }

    public function getSettingsFields(): FieldList
    {
        return FieldList::create(TextField::create('Summary'));
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }

    public function canDelete($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }
}
