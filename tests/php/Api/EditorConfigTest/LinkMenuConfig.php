<?php

namespace SilverStripe\Admin\Tests\Api\EditorConfigTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\TinyMCE\TinyMCEConfig;

class LinkMenuConfig extends TinyMCEConfig implements TestOnly
{
    private static array $extensions = [
        LinkMenuExtension::class,
    ];
}
