<?php

namespace SilverStripe\Admin\Tests\Api\ListTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class ListNumberRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ListNumberRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Rank' => 'Int',
        'IsActive' => 'Boolean',
    ];

    private static array $summary_fields = [
        'Rank',
        'IsActive',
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
