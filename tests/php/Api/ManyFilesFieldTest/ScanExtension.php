<?php

namespace SilverStripe\Admin\Tests\Api\ManyFilesFieldTest;

use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;

class ScanExtension extends Extension implements TestOnly
{
    private static array $has_one = [
        'ScanOwner' => ManyFilesRecord::class,
    ];
}
