<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Security\Member;

/**
 * Queues JobWork to run as a member. A module that provides a queue binds it in the Injector as this interface.
 */
interface JobQueue
{
    /**
     * @param class-string<JobWork> $workClass
     * @param array<string, mixed> $data The input of the work, as JSON-safe values
     * @return HTTPResponse The 202 response, with the Location header and the job body
     */
    public function queue(string $workClass, array $data, Member $member): HTTPResponse;
}
