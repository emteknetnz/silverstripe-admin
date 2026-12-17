<?php

namespace SilverStripe\Admin\Tests\AdminRootControllerRedirectTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RedirectTestWidget extends DataObject implements TestOnly
{
    private static $table_name = 'AdminRootControllerRedirectTest_Widget';

    private static $db = [
        'Title' => 'Varchar',
    ];
}
