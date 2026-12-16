<?php

namespace SilverStripe\Admin\Tests\Api\RepresentationTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RepresentationTag extends DataObject implements TestOnly
{
    private static string $table_name = 'RepresentationTag';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
