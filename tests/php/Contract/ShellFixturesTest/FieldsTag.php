<?php

namespace SilverStripe\Admin\Tests\Contract\ShellFixturesTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

/**
 * @property string $Title
 */
class FieldsTag extends DataObject implements TestOnly
{
    private static string $table_name = 'ShellFixturesTest_FieldsTag';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    public function canView($member = null): bool
    {
        return Permission::check('CMS_ACCESS_' . FieldsAdmin::class, 'any', $member);
    }

    public function canEdit($member = null)
    {
        return parent::canEdit($member);
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
