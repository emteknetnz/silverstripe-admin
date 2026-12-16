<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Dev\TestOnly;

class RegistryTestChild extends RegistryTestParent implements TestOnly
{
    private static string $table_name = 'RegistryTestChild';
}
