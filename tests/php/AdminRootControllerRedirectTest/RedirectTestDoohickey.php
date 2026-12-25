<?php

namespace SilverStripe\Admin\Tests\AdminRootControllerRedirectTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RedirectTestDoohickey extends DataObject implements TestOnly
{
    private static $table_name = 'AdminRootControllerRedirectTest_Doohickey';

    private static $db = [
        'Title' => 'Varchar',
    ];
}
