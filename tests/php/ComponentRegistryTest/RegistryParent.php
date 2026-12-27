<?php

namespace SilverStripe\Admin\Tests\ComponentRegistryTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RegistryParent extends DataObject implements TestOnly
{
    private static string $table_name = 'RegistryParent';

    private static array $has_many = [
        'Rows' => RegistryRow::class,
    ];

    private static array $many_many = [
        'Tags' => RegistryRow::class,
    ];
}
