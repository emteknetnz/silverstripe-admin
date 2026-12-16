<?php

namespace SilverStripe\Admin\Tests\Api\ListTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Versioned\Versioned;

/**
 * @mixin Versioned
 */
class ListVersionedRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ListVersionedRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $summary_fields = [
        'Title',
    ];

    private static array $extensions = [
        Versioned::class,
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

    public function canPublish($member = null)
    {
        return true;
    }
}
