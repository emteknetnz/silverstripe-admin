<?php

namespace SilverStripe\Admin\Tests\Api\WriteTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class WriteOther extends DataObject implements TestOnly
{
    private static string $table_name = 'WriteOther';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
