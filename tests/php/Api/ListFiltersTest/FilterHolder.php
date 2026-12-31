<?php

namespace SilverStripe\Admin\Tests\Api\ListFiltersTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\DropdownField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;
use SilverStripe\Security\Permission;

/**
 * @method FilterItem Chosen()
 * @method HasManyList<FilterItem> Items()
 */
class FilterHolder extends DataObject implements TestOnly
{
    private static string $table_name = 'ListFiltersHolder';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Chosen' => FilterItem::class,
    ];

    private static array $has_many = [
        'Items' => FilterItem::class . '.Holder',
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            GridField::create('Items', 'Items', $this->Items()),
            DropdownField::create('ChosenID', 'Chosen', FilterItem::get()->map())
        );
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
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'ADMIN');
    }
}
