<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\CompositeField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class KindsLegacyRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'KindsLegacyRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Legacy' => 'Varchar',
        'Archived' => 'Varchar',
    ];

    public function getCMSFields()
    {
        return FieldList::create(TabSet::create(
            'Root',
            Tab::create(
                'Main',
                TextField::create('Title'),
                KindsLegacyField::create('Legacy'),
                CompositeField::create(KindsOtherLegacyField::create('Archived')),
                KindsDecorField::create('Decor')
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
