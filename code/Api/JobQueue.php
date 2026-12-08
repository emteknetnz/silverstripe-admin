<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Security\Member;

/**
 * Queues a JobWork. Another module binds an implementation in Injector, so admin does not name a job module.
 */
interface JobQueue
{
    /**
     * @param class-string<JobWork> $workClass
     * @return HTTPResponse The 202 answer with Location and the job body
     */
    public function queue(string $workClass, array $data, Member $member): HTTPResponse;
}
