<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Injector\Injectable;

/**
 * The unlock action: clears the failed login count and the lock-out time of the member.
 */
class UnlockMemberHandler
{
    use Injectable;

    public function handle(ApiContext $context, array $data): mixed
    {
        $member = $context->getRecord();
        $member->FailedLoginCount = 0;
        $member->LockedOutUntil = null;
        $member->write();
        return null;
    }
}
