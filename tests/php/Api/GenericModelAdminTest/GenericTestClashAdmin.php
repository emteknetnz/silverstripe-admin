<?php

namespace SilverStripe\Admin\Tests\Api\GenericModelAdminTest;

use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\Other\GenericTestGadget;
use SilverStripe\Dev\TestOnly;

class GenericTestClashAdmin extends ModelAdmin implements TestOnly
{
    private static string $url_segment = 'generic-test-clash';

    private static array $managed_models = [
        GenericTestGadget::class,
    ];
}
