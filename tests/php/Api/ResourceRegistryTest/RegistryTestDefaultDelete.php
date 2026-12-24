<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RegistryTestDefaultDelete extends DataObject implements TestOnly
{
    private static string $table_name = 'RegistryTestDefaultDelete';

    private static array $db = [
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

    public function canCreate($member = null, $context = [])
    {
        return true;
    }
}
