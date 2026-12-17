<?php

namespace SilverStripe\Admin\Tests\Api\GenericModelAdminTest;

use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Dev\TestOnly;

class GenericTestDefaultCodeAdmin extends ModelAdmin implements TestOnly
{
    private static string $url_segment = 'generic-test-default';

    private static array $managed_models = [
        GenericTestTool::class,
    ];
}
