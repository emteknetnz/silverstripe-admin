<?php

namespace SilverStripe\Admin\Tests\Api\PositionTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class PositionPlain extends DataObject implements TestOnly
{
    private static string $table_name = 'PositionPlain';

    private static array $db = [
        'Title' => 'Varchar',
        'Sort' => 'Int',
    ];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'));
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
