<?php

namespace SilverStripe\Admin\Tests\Api\EditorConfigTest;

use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;

class LinkMenuExtension extends Extension implements TestOnly
{
    protected function updateLinkMenu(array &$items): void
    {
        $items[] = ['name' => 'custom', 'title' => 'Custom link', 'form' => 'my-custom-link'];
    }
}
