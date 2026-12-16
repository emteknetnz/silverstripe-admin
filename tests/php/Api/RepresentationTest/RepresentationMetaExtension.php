<?php

namespace SilverStripe\Admin\Tests\Api\RepresentationTest;

use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

class RepresentationMetaExtension extends Extension implements TestOnly
{
    public function updateApiMeta(array &$meta, ?Member $member): void
    {
        $meta['can']['approve'] = $member !== null && Permission::checkMember($member, 'ADMIN');
    }
}
