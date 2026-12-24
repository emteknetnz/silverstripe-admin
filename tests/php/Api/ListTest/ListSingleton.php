<?php

namespace SilverStripe\Admin\Tests\Api\ListTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class ListSingleton extends DataObject implements TestOnly
{
    private static string $table_name = 'ListSingleton';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    public static function current(): ListSingleton
    {
        $record = ListSingleton::get()->first();
        if (!$record) {
            $record = ListSingleton::create();
            $record->write();
        }
        return $record;
    }

    public function canView($member = null)
    {
        return true;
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
