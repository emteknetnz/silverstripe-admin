<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RegistryTestParent extends DataObject implements TestOnly
{
    private static string $table_name = 'RegistryTestParent';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
    ];

    private static array $summary_fields = ['Title', 'Code'];

    public static function current(): static
    {
        return static::create(['Title' => 'jig-singleton']);
    }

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
