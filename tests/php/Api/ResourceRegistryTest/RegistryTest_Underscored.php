<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

// The underscore is the case under test: how a resource name is derived from it
// phpcs:ignore Squiz.Classes.ValidClassName
class RegistryTest_Underscored extends DataObject implements TestOnly
{
    private static string $table_name = 'RegistryTest_Underscored';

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

    public function canDelete($member = null)
    {
        return true;
    }

    public function canCreate($member = null, $context = [])
    {
        return true;
    }
}
