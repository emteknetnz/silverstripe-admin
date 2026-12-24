<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RegistryTestOwnedPart extends DataObject implements TestOnly
{
    private static string $table_name = 'RegistryTestOwnedPart';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Owner' => RegistryTestOwner::class,
    ];
}
