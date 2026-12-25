<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

/**
 * @method KindsRecord Record()
 */
class KindsSecret extends DataObject implements TestOnly
{
    private static string $table_name = 'KindsSecret';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Record' => KindsRecord::class,
    ];
}
