<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Security\Member;
use SilverStripe\Security\PasswordEncryptor;

/**
 * The change-password operation: {"current", "new"} on the record of the user only.
 */
class ChangePasswordHandler extends PasswordOperationHandler
{
    protected function getAllowedKeys(): array
    {
        return ['current', 'new'];
    }

    protected function checkRecordAllowed(Member $target, Member $user): void
    {
        if ((string) $target->ID !== (string) $user->ID) {
            throw new ApiException(
                403,
                'forbidden',
                _t(__CLASS__ . '.OWN_RECORD_ONLY', 'You can change only your own password with this action.')
            );
        }
    }

    protected function checkBody(Member $target, array $data): void
    {
        $current = $data['current'] ?? null;
        if (!is_string($current) || $current === '' || !$this->isPasswordRight($target, $current)) {
            throw new ApiException(
                422,
                'validation_failed',
                _t(__CLASS__ . '.CURRENT_WRONG', 'The current password is missing or wrong.'),
                'current'
            );
        }
        parent::checkBody($target, $data);
    }

    /**
     * Checks the stored hash only. The authenticator also counts a failed login, a write that the operation's rollback
     * on a refusal would undo.
     */
    private function isPasswordRight(Member $target, string $password): bool
    {
        return PasswordEncryptor::create_for_algorithm($target->PasswordEncryption)
            ->check((string) $target->Password, $password, (string) $target->Salt, $target);
    }
}
