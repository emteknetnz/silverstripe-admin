<?php

namespace SilverStripe\Admin\Tests\Api\ConcurrencyTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class ConcurrencyRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ConcurrencyRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Summary' => 'Varchar',
    ];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'));
    }

    public function getSettingsFields(): FieldList
    {
        return FieldList::create(TextField::create('Summary'));
    }

    public function canView($member = null)
    {
        return true;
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
