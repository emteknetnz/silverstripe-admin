<?php

namespace SilverStripe\Admin\Tests\Api\ActionCoreTest;

use RuntimeException;
use SilverStripe\Admin\Api\CollectionActionHandler;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Security\Member;

class TallyFailHandler implements CollectionActionHandler
{
    public function handle(array $action, array $data, Member $member): HTTPResponse
    {
        ActionOther::create(['Title' => 'Tallied'])->write();
        throw new RuntimeException('Secret detail 42');
    }
}
