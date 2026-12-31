<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Security\Member;

/**
 * The part that change-password and set-password share. Both go through Member::changePassword(), so the model
 * saves the password hashed, clears the auto-login hash and sends the notification email.
 */
abstract class PasswordOperationHandler implements RecordOperationHandler, RecordOperationGuard
{
    use Injectable;

    /**
     * @return string[] The keys the body may hold
     */
    abstract protected function getAllowedKeys(): array;

    /**
     * @param array<string, mixed> $data The decoded JSON object
     * @throws ApiException 422 for a key or value that is refused
     */
    public function handle(ApiContext $context, array $data): array
    {
        /** @var Member $target */
        $target = $context->getRecord();
        foreach (array_keys($data) as $key) {
            if (!in_array($key, $this->getAllowedKeys(), true)) {
                throw new ApiException(
                    422,
                    'field_not_writable',
                    _t(__CLASS__ . '.KEY_NOT_ACCEPTED', 'The "{key}" key is not accepted by this action.', ['key' => $key]),
                    (string) $key
                );
            }
        }
        $this->checkBody($target, $data);
        $this->applyPassword($target, $data);
        return RecordRepresenter::singleton()->representWritten($context);
    }

    /**
     * @param array<string, mixed> $data
     * @throws ApiException 422
     */
    protected function checkBody(Member $target, array $data): void
    {
        if (!is_string($data['new'] ?? null) || $data['new'] === '') {
            throw new ApiException(
                422,
                'validation_failed',
                _t(__CLASS__ . '.NEW_REQUIRED', 'The new password must be a non-empty string.'),
                'new'
            );
        }
    }

    /**
     * @param array<string, mixed> $data
     * @throws ApiException 422 when the password validator of the site refuses the new password
     */
    protected function applyPassword(Member $target, array $data): void
    {
        $result = $target->changePassword($data['new']);
        if (!$result->isValid()) {
            // Every message goes on the new password, whatever field the validator names
            $messages = array_values($result->getMessages());
            $messages = array_map(fn (array $message) => ['fieldName' => 'new'] + $message, $messages);
            if ($messages) {
                throw ApiException::fromMessages($messages);
            }
            $invalid = _t(__CLASS__ . '.NEW_INVALID', 'The new password is not valid.');
            throw new ApiException(422, 'validation_failed', $invalid, 'new');
        }
    }
}
