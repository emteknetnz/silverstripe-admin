<?php

namespace SilverStripe\Admin\Tests\AdminRootControllerRedirectTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RedirectTestGizmo extends DataObject implements TestOnly
{
    private static $table_name = 'AdminRootControllerRedirectTest_Gizmo';

    private static $db = [
        'Title' => 'Varchar',
    ];
}
