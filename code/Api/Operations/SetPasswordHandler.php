<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * The set-password operation: {"new", "requireChange"?} on the record of another member.
 */
class SetPasswordHandler extends PasswordOperationHandler
{
    protected function getAllowedKeys(): array
    {
        return ['new', 'requireChange'];
    }

    public function appliesTo(DataObject $record, Member $member): bool
    {
        return (string) $record->ID !== (string) $member->ID;
    }

    protected function checkBody(Member $target, array $data): void
    {
        if (isset($data['requireChange']) && !is_bool($data['requireChange'])) {
            throw new ApiException(
                422,
                'validation_failed',
                _t(__CLASS__ . '.REQUIRE_CHANGE_BOOLEAN', 'The requireChange key must be true or false.'),
                'requireChange'
            );
        }
        parent::checkBody($target, $data);
    }

    protected function applyPassword(Member $target, array $data): void
    {
        if (!empty($data['requireChange'])) {
            // Set before changePassword(), so its one write stores it
            $target->saveRequiresPasswordChangeOnNextLogin(1);
        }
        parent::applyPassword($target, $data);
    }
}
