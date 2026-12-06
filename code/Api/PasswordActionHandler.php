<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Security\Member;

/**
 * Shared part of the change-password and set-password actions. Both go through Member::changePassword().
 */
abstract class PasswordActionHandler
{
    use Injectable;

    /**
     * @return string[] The keys the body may hold, the first ones required
     */
    abstract protected function getAllowedKeys(): array;

    /**
     * @throws ApiException 403 when the action is not for this record
     */
    abstract protected function assertRecordAllowed(Member $target, Member $user): void;

    public function handle(ApiContext $context, array $data): void
    {
        $target = $context->getRecord();
        $this->assertRecordAllowed($target, $context->getMember());
        foreach (array_keys($data) as $key) {
            if (!in_array($key, $this->getAllowedKeys(), true)) {
                throw new ApiException(422, 'field_not_writable', 'This key cannot be sent.', (string) $key);
            }
        }
        $this->assertBody($target, $data);
        $this->applyPassword($target, $data);
    }

    protected function assertBody(Member $target, array $data): void
    {
        if (!is_string($data['new'] ?? null) || $data['new'] === '') {
            throw new ApiException(422, 'validation_failed', 'The new password must be a non-empty string.', 'new');
        }
    }

    protected function applyPassword(Member $target, array $data): void
    {
        $result = $target->changePassword($data['new']);
        if (!$result->isValid()) {
            throw new ApiException(422, 'validation_failed', strip_tags($result->getMessages()[0]['message'] ?? 'The new password is not valid.'), 'new');
        }
    }
}
