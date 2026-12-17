<?php

namespace SilverStripe\Admin\Tests\Api\GenericModelAdminTest;

use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Dev\TestOnly;

class GenericTestAdmin extends ModelAdmin implements TestOnly
{
    private static string $url_segment = 'generic-test';

    private static array $managed_models = [
        GenericTestGadget::class,
        GenericTestCategory::class,
    ];

    private static string|array $required_permission_codes = 'CMS_ACCESS_GenericTestAdmin';
}
