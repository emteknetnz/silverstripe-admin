<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Security\Member;
use Symfony\Component\Validator\Constraints\PasswordStrength;
use Symfony\Component\Validator\Constraints\PasswordStrengthValidator;

/**
 * The password-strength collection operation: scores a password as ConfirmedPasswordField::strength() does, and stores nothing.
 */
class PasswordStrengthHandler implements CollectionOperationHandler
{
    use Injectable;

    private const MAX_SCORE = PasswordStrength::STRENGTH_VERY_STRONG;

    public function handle(ServedClass $entry, OperationDefinition $definition, array $data, Member $member): array
    {
        $password = $data['password'] ?? null;
        if (!is_string($password)) {
            throw new ApiException(
                422,
                'validation_failed',
                _t(__CLASS__ . '.PASSWORD_REQUIRED', 'The password must be a string.'),
                'password'
            );
        }
        $score = PasswordStrengthValidator::estimateStrength($password);
        return ['score' => $score, 'max' => PasswordStrengthHandler::MAX_SCORE, 'passes' => $score >= PasswordStrength::STRENGTH_MEDIUM];
    }
}
