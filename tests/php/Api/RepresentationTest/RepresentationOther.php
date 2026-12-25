<?php

namespace SilverStripe\Admin\Tests\Api\RepresentationTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RepresentationOther extends DataObject implements TestOnly
{
    private static string $table_name = 'RepresentationOther';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
