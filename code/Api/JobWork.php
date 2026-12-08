<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Security\Member;

/**
 * One unit of work that a JobQueue can run later, as the member who asked for it.
 */
interface JobWork
{
    /**
     * @param array $data What the caller passed to JobQueue::queue(), as plain arrays and scalars
     * @return array The job result. An optional target key holds a resource link.
     */
    public function run(array $data, Member $member): array;
}
