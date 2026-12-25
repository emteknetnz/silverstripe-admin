<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * Implemented by the handler of a record operation that serves only some of the records its classes cover. The runner
 * asks it after the can*() method passes, so meta.can, the served form, the single route and each batch item agree.
 */
interface RecordOperationGuard
{
    public function appliesTo(DataObject $record, Member $member): bool;
}
