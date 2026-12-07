<?php

namespace SilverStripe\Admin\Tests\Api\ThroughRelationsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

/**
 * @property string $Name
 */
class ThroughSponsor extends DataObject implements TestOnly
{
    private static string $table_name = 'ThroughRelationsTest_ThroughSponsor';

    private static array $db = [
        'Name' => 'Varchar',
    ];

    public function canView($member = null)
    {
        return Permission::check('CMS_ACCESS_CMSMain', 'any', $member);
    }

    public function canEdit($member = null)
    {
        return Permission::check('SITETREE_REORGANISE', 'any', $member);
    }

    public function canDelete($member = null)
    {
        return Permission::check('SITETREE_REORGANISE', 'any', $member);
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::check('SITETREE_REORGANISE', 'any', $member);
    }
}
