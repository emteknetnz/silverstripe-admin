<?php

namespace SilverStripe\Admin\Tests\Api\GenericModelAdminTest\Other;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class GenericTestGadget extends DataObject implements TestOnly
{
    private static string $table_name = 'GenericTestOtherGadget';

    private static array $db = [
        'Title' => 'Varchar',
    ];
}
