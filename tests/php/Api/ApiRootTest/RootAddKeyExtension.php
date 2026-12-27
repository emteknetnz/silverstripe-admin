<?php

namespace SilverStripe\Admin\Tests\Api\ApiRootTest;

use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\Member;

class RootAddKeyExtension extends Extension implements TestOnly
{
    public function updateApiRootConfig(array &$config, Member $member): void
    {
        $config['jigExtra'] = 'x';
        $config['jigOther'] = 1;
    }
}
