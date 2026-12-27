<?php

namespace SilverStripe\Admin\Tests\ComponentRegistryTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RegistryRow extends DataObject implements TestOnly
{
    private static string $table_name = 'RegistryRow';

    private static array $has_one = [
        'Parent' => RegistryParent::class,
    ];
}
