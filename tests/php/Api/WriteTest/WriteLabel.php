<?php

namespace SilverStripe\Admin\Tests\Api\WriteTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class WriteLabel extends DataObject implements TestOnly
{
    private static string $table_name = 'WriteLabel';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
