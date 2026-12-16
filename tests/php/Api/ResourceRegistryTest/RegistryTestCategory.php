<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RegistryTestCategory extends DataObject implements TestOnly
{
    private static string $table_name = 'RegistryTestCategory';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
