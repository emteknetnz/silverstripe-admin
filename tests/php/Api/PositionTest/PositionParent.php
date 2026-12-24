<?php

namespace SilverStripe\Admin\Tests\Api\PositionTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @method ManyManyList<PositionTag> Tags()
 */
class PositionParent extends DataObject implements TestOnly
{
    private static string $table_name = 'PositionParent';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $many_many = [
        'Tags' => PositionTag::class,
    ];

    private static array $many_many_extraFields = [
        'Tags' => ['Sort' => 'Int'],
    ];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'), GridField::create('Tags', 'Tags', $this->Tags()));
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
