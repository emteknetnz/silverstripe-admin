<?php

namespace SilverStripe\Admin\Tests\Api\GenericModelAdminTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class GenericTestTool extends DataObject implements TestOnly
{
    private static string $table_name = 'GenericTestTool';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
