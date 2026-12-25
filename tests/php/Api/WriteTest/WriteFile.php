<?php

namespace SilverStripe\Admin\Tests\Api\WriteTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class WriteFile extends DataObject implements TestOnly
{
    private static string $table_name = 'WriteFile';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
