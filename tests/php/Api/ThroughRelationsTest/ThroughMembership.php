<?php

namespace SilverStripe\Admin\Tests\Api\ThroughRelationsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

/**
 * @property string $Role
 * @property int $Sort
 * @method ThroughTeam Team()
 * @method ThroughPlayer Player()
 */
class ThroughMembership extends DataObject implements TestOnly
{
    private static string $table_name = 'ThroughRelationsTest_ThroughMembership';

    private static array $db = [
        'Role' => 'Varchar',
        'Sort' => 'Int',
    ];

    private static array $has_one = [
        'Team' => ThroughTeam::class,
        'Player' => ThroughPlayer::class,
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
