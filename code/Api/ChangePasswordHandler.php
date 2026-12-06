<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Security\Member;

/**
 * Action change-password: {"current", "new"} on the record of the user only.
 */
class ChangePasswordHandler extends PasswordActionHandler
{
    protected function getAllowedKeys(): array
    {
        return ['current', 'new'];
    }

    protected function assertRecordAllowed(Member $target, Member $user): void
    {
        if ($target->ID !== $user->ID) {
            throw new ApiException(403, 'forbidden', 'You can change only your own password with this action.');
        }
    }

    protected function assertBody(Member $target, array $data): void
    {
        $current = $data['current'] ?? null;
        if (!is_string($current) || $current === '' || !SudoModeHandler::singleton()->isPasswordRight($target, $current)) {
            throw new ApiException(422, 'validation_failed', 'The current password is missing or wrong.', 'current');
        }
        parent::assertBody($target, $data);
    }
}
