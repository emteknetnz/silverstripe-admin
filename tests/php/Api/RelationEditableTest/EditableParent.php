<?php

namespace SilverStripe\Admin\Tests\Api\RelationEditableTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @method HasManyList<EditableRow> Rows()
 * @method ManyManyList<EditableTag> Tags()
 */
class EditableParent extends DataObject implements TestOnly
{
    private static string $table_name = 'RelationEditableTest_Parent';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_many = [
        'Rows' => EditableRow::class,
    ];

    private static array $many_many = [
        'Tags' => EditableTag::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TabSet::create(
            'Root',
            Tab::create(
                'Main',
                TextField::create('Title'),
                GridField::create('Rows', 'Rows', $this->Rows()),
                GridField::create('Tags', 'Tags', $this->Tags())
            )
        ));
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
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canDelete($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }
}
