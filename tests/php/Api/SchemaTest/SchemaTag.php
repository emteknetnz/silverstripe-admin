<?php

namespace SilverStripe\Admin\Tests\Api\SchemaTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class SchemaTag extends DataObject implements TestOnly
{
    private static string $table_name = 'SchemaTag';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
