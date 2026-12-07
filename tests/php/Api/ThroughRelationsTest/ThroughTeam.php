<?php

namespace SilverStripe\Admin\Tests\Api\ThroughRelationsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\ORM\ManyManyThroughList;
use SilverStripe\Security\Permission;

/**
 * @property string $Title
 * @method ManyManyThroughList<ThroughPlayer> Players()
 * @method ManyManyList<ThroughSponsor> Sponsors()
 */
class ThroughTeam extends DataObject implements TestOnly
{
    private static string $table_name = 'ThroughRelationsTest_ThroughTeam';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $many_many = [
        'Players' => [
            'through' => ThroughMembership::class,
            'from' => 'Team',
            'to' => 'Player',
        ],
        'Sponsors' => ThroughSponsor::class,
    ];

    private static array $many_many_extraFields = [
        'Sponsors' => ['Amount' => 'Int'],
    ];

    public function getCMSFields()
    {
        return FieldList::create([
            TextField::create('Title'),
            GridField::create('Players', 'Players', $this->Players()),
            GridField::create('Sponsors', 'Sponsors', $this->Sponsors()),
        ]);
    }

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
