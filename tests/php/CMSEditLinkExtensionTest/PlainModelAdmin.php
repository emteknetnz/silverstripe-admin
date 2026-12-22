<?php

namespace SilverStripe\Admin\Tests\CMSEditLinkExtensionTest;

use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Dev\TestOnly;

class PlainModelAdmin extends ModelAdmin implements TestOnly
{
    private static $url_segment = 'plain-cms-edit-test';

    private static $managed_models = [
        ManagedDataObject::class,
    ];
}
