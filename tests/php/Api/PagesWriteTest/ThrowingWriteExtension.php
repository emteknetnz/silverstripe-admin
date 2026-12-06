<?php

namespace SilverStripe\Admin\Tests\Api\PagesWriteTest;

use Error;
use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\Queries\SQLUpdate;

class ThrowingWriteExtension extends Extension implements TestOnly
{
    public static int $calls = 0;

    protected function onBeforeWrite(): void
    {
        if ($this->getOwner()->Title !== 'Throw') {
            return;
        }
        ThrowingWriteExtension::$calls++;
        SQLUpdate::create('"SiteTree"', ['"MenuTitle"' => 'Written before the throw'], ['"ID"' => $this->getOwner()->ID])->execute();
        throw new Error('ThrowingWriteExtension refused the write');
    }
}
