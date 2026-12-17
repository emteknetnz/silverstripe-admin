<?php

namespace SilverStripe\Admin\Tests\AdminRootControllerRedirectTest;

use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Dev\TestOnly;

class RedirectTestAdmin extends ModelAdmin implements TestOnly
{
    private static $url_segment = 'redirect-test';

    private static $managed_models = [
        RedirectTestWidget::class,
        RedirectTestGizmo::class,
    ];

    private static $required_permission_codes = 'CMS_ACCESS_RedirectTestAdmin';
}
