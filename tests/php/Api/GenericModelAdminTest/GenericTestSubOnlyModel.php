<?php

namespace SilverStripe\Admin\Tests\Api\GenericModelAdminTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class GenericTestSubOnlyModel extends DataObject implements TestOnly
{
    private static string $table_name = 'GenericTestSubOnlyModel';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
