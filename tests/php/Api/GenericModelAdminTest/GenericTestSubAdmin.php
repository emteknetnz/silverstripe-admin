<?php

namespace SilverStripe\Admin\Tests\Api\GenericModelAdminTest;

use SilverStripe\Dev\TestOnly;

class GenericTestSubAdmin extends GenericTestAdmin implements TestOnly
{
    private static string $url_segment = 'generic-test-sub';

    private static array $managed_models = [
        GenericTestSubOnlyModel::class,
    ];
}
