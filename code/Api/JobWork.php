<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Security\Member;

/**
 * One unit of work that a JobQueue may run later, or that JobRunner runs in the request.
 */
interface JobWork
{
    /**
     * @param array<string, mixed> $data The input of the work, as JSON-safe values
     * @return array<string, mixed> The job result, with an optional "target" key that holds a resource link
     */
    public function run(array $data, Member $member): array;
}
