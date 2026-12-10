<?php

namespace SilverStripe\Admin\Tests\Api\EditorLinksTest;

use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;

class PhoneLinkMenuExtension extends Extension implements TestOnly
{
    protected function updateLinkMenu(array &$items): void
    {
        $items[] = ['name' => 'phone', 'title' => 'Link to phone number', 'form' => 'editor-phone-link'];
    }
}
