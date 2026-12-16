<?php

namespace SilverStripe\Admin\Tests\Api\ConfirmTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

class ConfirmRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ConfirmRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $summary_fields = ['Title'];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'));
    }

    public function confirmTouch(Member $member): ?string
    {
        return $this->Title === 'Quiet' ? null : "Touch {$this->Title} as {$member->Email}?";
    }

    public function confirmShout(Member $member): ?string
    {
        return $this->Title === 'Loud' ? "Shout at {$this->Title}?" : null;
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
}
