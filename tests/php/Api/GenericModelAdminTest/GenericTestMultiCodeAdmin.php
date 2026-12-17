<?php

namespace SilverStripe\Admin\Tests\Api\GenericModelAdminTest;

use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\PermissionRole;

class GenericTestMultiCodeAdmin extends ModelAdmin implements TestOnly
{
    private static string $url_segment = 'generic-test-multi';

    private static array $managed_models = [
        PermissionRole::class,
    ];

    private static string|array $required_permission_codes = ['GENERIC_TEST_FIRST', 'GENERIC_TEST_SECOND'];
}
