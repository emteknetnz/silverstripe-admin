<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Security\Member;

/**
 * Action set-password: {"new", "requireChange"?} on the record of another member.
 */
class SetPasswordHandler extends PasswordActionHandler
{
    protected function getAllowedKeys(): array
    {
        return ['new', 'requireChange'];
    }

    protected function assertRecordAllowed(Member $target, Member $user): void
    {
        if ($target->ID === $user->ID) {
            throw new ApiException(403, 'forbidden', 'You cannot set your own password with this action.');
        }
    }

    protected function assertBody(Member $target, array $data): void
    {
        if (isset($data['requireChange']) && !is_bool($data['requireChange'])) {
            throw new ApiException(422, 'validation_failed', 'requireChange must be true or false.', 'requireChange');
        }
        parent::assertBody($target, $data);
    }

    protected function applyPassword(Member $target, array $data): void
    {
        if (!empty($data['requireChange'])) {
            // Set before the write, so the one write of changePassword() stores it
            $target->saveRequiresPasswordChangeOnNextLogin(1);
        }
        parent::applyPassword($target, $data);
    }
}
