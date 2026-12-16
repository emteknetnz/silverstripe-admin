<?php

namespace SilverStripe\Admin\Tests\Api\JobSeamTest;

use SilverStripe\Admin\Api\JobWork;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\Member;

class EchoWork implements JobWork, TestOnly
{
    public static int $runs = 0;

    public function run(array $data, Member $member): array
    {
        EchoWork::$runs++;
        return [
            'echo' => $data['value'],
            'member' => $member->Email,
            'target' => '/admin/api/framework/members/' . $member->ID,
        ];
    }
}
