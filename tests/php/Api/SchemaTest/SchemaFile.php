<?php

namespace SilverStripe\Admin\Tests\Api\SchemaTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class SchemaFile extends DataObject implements TestOnly
{
    private static string $table_name = 'SchemaFile';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
