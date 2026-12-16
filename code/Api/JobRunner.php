<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Security\Member;

/**
 * The seam between a caller that has work and a queue that may not be installed.
 */
class JobRunner
{
    use Injectable;

    /**
     * @param class-string<JobWork> $workClass
     * @param array<string, mixed> $data The input of the work, as JSON-safe values
     * @return HTTPResponse|array<string, mixed> The queue's 202 response, or the result of the work when no JobQueue is bound
     */
    public function queueOrRun(string $workClass, array $data, Member $member): HTTPResponse|array
    {
        $injector = Injector::inst();
        if ($injector->has(JobQueue::class)) {
            return $injector->get(JobQueue::class)->queue($workClass, $data, $member);
        }
        return $injector->get($workClass)->run($data, $member);
    }
}
