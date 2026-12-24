<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HiddenClass;

// Hidden, so it is not creatable and only the check on the entry's own class can find it
class RegistryTestHiddenBase extends DataObject implements TestOnly, HiddenClass
{
    private static string $table_name = 'RegistryTestHiddenBase';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
