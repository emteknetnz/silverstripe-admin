<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Dev\TestOnly;

class RegistryTestGrandchild extends RegistryTestChild implements TestOnly
{
    private static string $table_name = 'RegistryTestGrandchild';
}
