<?php

namespace SilverStripe\Admin\Tests\Api\BatchOperationTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;
use SilverStripe\Versioned\Versioned;

class BatchRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'BatchRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Locked' => 'Varchar',
    ];

    private static array $summary_fields = ['Title'];

    private static array $extensions = [
        Versioned::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'));
    }

    public function canView($member = null)
    {
        return Permission::check('CMS_ACCESS_CMSMain', 'any', $member) && $this->Title !== 'Hidden';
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
