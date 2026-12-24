<?php

namespace SilverStripe\Admin\Tests\Api\ListTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class ListTypedRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ListTypedRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
        'Rank' => 'Int',
        'IsActive' => 'Boolean',
    ];

    private static array $summary_fields = [
        'Title',
    ];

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
