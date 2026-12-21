<?php

namespace SilverStripe\Admin\Tests\Api\OperationCoreTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;
use SilverStripe\Versioned\Versioned;

class OperationRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'OperationRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Locked' => 'Varchar',
    ];

    private static array $extensions = [
        Versioned::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'));
    }

    public function getLockingFields(): FieldList
    {
        return FieldList::create(TextField::create('Locked'));
    }

    public function getEmptyFields(): FieldList
    {
        return FieldList::create();
    }

    public function canView($member = null)
    {
        return Permission::check('CMS_ACCESS_CMSMain', 'any', $member);
    }

    public function canEdit($member = null)
    {
        return Permission::check('EDIT_SITECONFIG', 'any', $member);
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::check('EDIT_SITECONFIG', 'any', $member);
    }

    public function canDelete($member = null)
    {
        return Permission::check('EDIT_SITECONFIG', 'any', $member);
    }

    public function canStamp($member = null)
    {
        return Permission::check('ADMIN', 'any', $member);
    }
}
