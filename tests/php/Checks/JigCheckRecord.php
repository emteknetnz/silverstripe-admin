<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;
use SilverStripe\Versioned\Versioned;

/**
 * @mixin Versioned
 */
class JigCheckRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'JigCheckRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Content' => 'Text',
        'Code' => 'Varchar',
    ];

    private static array $extensions = [
        Versioned::class,
    ];

    public function canView($member = null)
    {
        return (bool) Permission::check('CMS_ACCESS_CMSMain', 'any', $member);
    }

    public function canEdit($member = null)
    {
        return (bool) Permission::check('EDIT_SITECONFIG', 'any', $member);
    }

    public function canCreate($member = null, $context = [])
    {
        return (bool) Permission::check('EDIT_SITECONFIG', 'any', $member);
    }

    public function canDelete($member = null)
    {
        return (bool) Permission::check('EDIT_SITECONFIG', 'any', $member);
    }

    public function canPublish($member = null)
    {
        return (bool) Permission::check('ADMIN', 'any', $member);
    }
}
