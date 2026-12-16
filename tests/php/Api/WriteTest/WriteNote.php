<?php

namespace SilverStripe\Admin\Tests\Api\WriteTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class WriteNote extends DataObject implements TestOnly
{
    private static string $table_name = 'WriteNote';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
