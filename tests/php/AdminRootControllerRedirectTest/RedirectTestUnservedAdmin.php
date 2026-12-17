<?php

namespace SilverStripe\Admin\Tests\AdminRootControllerRedirectTest;

use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Dev\TestOnly;

class RedirectTestUnservedAdmin extends ModelAdmin implements TestOnly
{
    private static $url_segment = 'redirect-unserved';

    private static $managed_models = [
        RedirectTestDoohickey::class,
    ];
}
