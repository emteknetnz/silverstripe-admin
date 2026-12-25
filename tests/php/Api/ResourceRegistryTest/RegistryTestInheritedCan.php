<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RegistryTestInheritedCan extends DataObject implements TestOnly
{
    private static string $table_name = 'RegistryTestInheritedCan';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
