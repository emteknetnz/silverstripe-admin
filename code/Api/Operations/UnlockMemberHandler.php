<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Core\Injector\Injectable;

/**
 * The unlock operation: clears the failed login count and the lock-out time of the member.
 */
class UnlockMemberHandler implements RecordOperationHandler
{
    use Injectable;

    public function handle(ApiContext $context, array $data): array
    {
        $member = $context->getRecord();
        $member->FailedLoginCount = 0;
        $member->LockedOutUntil = null;
        $member->write();
        return RecordRepresenter::singleton()->representWritten($context);
    }
}
