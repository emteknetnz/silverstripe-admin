<?php

namespace SilverStripe\Admin\Tests\Api\GenericModelAdminTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class GenericTestCategory extends DataObject implements TestOnly
{
    private static string $table_name = 'GenericTestCategory';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
