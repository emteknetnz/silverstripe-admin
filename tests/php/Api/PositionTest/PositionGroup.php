<?php

namespace SilverStripe\Admin\Tests\Api\PositionTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class PositionGroup extends DataObject implements TestOnly
{
    private static string $table_name = 'PositionGroup';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
