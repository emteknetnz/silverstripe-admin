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
abstract class PasswordOperationHandler implements RecordOperationHandler
{
    use Injectable;

    /**
     * @return string[] The keys the body may hold
     */
    abstract protected function getAllowedKeys(): array;

    /**
     * @throws ApiException 403 when the operation is not for this record
     */
    abstract protected function checkRecordAllowed(Member $target, Member $user): void;

    /**
     * @param array<string, mixed> $data The decoded JSON object
     * @throws ApiException 403 for a record the operation does not serve, 422 for a key or value that is refused
     */
    public function handle(ApiContext $context, array $data): array
    {
        /** @var Member $target */
        $target = $context->getRecord();
        $this->checkRecordAllowed($target, $context->getMember());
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
            $message = $result->getMessages()[0] ?? null;
            throw new ApiException(
                422,
                'validation_failed',
                $message ? html_entity_decode(strip_tags((string) $message['message']), ENT_QUOTES) : _t(__CLASS__ . '.NEW_INVALID', 'The new password is not valid.'),
                'new'
            );
        }
    }
}
