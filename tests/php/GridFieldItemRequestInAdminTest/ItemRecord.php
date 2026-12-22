<?php

namespace SilverStripe\Admin\Tests\GridFieldItemRequestInAdminTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class ItemRecord extends DataObject implements TestOnly
{
    private static $table_name = 'GridFieldItemRequestInAdminTest_ItemRecord';

    private static $db = [
        'Title' => 'Varchar',
    ];

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return true;
    }

    public function canDelete($member = null)
    {
        return true;
    }
}
