<?php

namespace SilverStripe\Admin\Tests\Api\ApiRootTest;

use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\Member;

class RootRemoveKeyExtension extends Extension implements TestOnly
{
    public function updateApiRootConfig(array &$config, Member $member): void
    {
        unset($config['logoutUrl']);
    }
}
