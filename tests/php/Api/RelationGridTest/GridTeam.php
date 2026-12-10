<?php

namespace SilverStripe\Admin\Tests\Api\RelationGridTest;

use SilverStripe\Admin\Tests\Api\ThroughRelationsTest\ThroughSponsor;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @property string $Title
 * @property string $Motto
 * @method ManyManyList<ThroughSponsor> Sponsors()
 */
class GridTeam extends DataObject implements TestOnly
{
    private static string $table_name = 'RelationGridTest_GridTeam';

    private static array $db = [
        'Title' => 'Varchar',
        'Motto' => 'Varchar',
    ];

    private static array $many_many = [
        'Sponsors' => ThroughSponsor::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TabSet::create(
            'Root',
            Tab::create(
                'Main',
                TextField::create('Title'),
                GridField::create('Sponsors', 'Sponsors', $this->Sponsors()),
                TextField::create('Motto')
            )
        ));
    }

    public function canView($member = null)
    {
        return Permission::check('ADMIN', 'any', $member);
    }

    public function canEdit($member = null)
    {
        return Permission::check('ADMIN', 'any', $member);
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::check('ADMIN', 'any', $member);
    }

    public function canDelete($member = null)
    {
        return Permission::check('ADMIN', 'any', $member);
    }
}
