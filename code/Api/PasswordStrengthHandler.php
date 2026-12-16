<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Security\Member;
use Symfony\Component\Validator\Constraints\PasswordStrength;
use Symfony\Component\Validator\Constraints\PasswordStrengthValidator;

/**
 * The password-strength collection action: scores a password as ConfirmedPasswordField::strength() does, and stores nothing.
 */
class PasswordStrengthHandler implements CollectionActionHandler
{
    use Injectable;

    private const MAX_SCORE = PasswordStrength::STRENGTH_VERY_STRONG;

    public function handle(array $action, array $data, Member $member): HTTPResponse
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
        return HTTPResponse::create(
            json_encode(
                ['score' => $score, 'max' => PasswordStrengthHandler::MAX_SCORE, 'passes' => $score >= PasswordStrength::STRENGTH_MEDIUM],
                JSON_UNESCAPED_SLASHES
            ),
            200
        )->addHeader('Content-Type', 'application/json')->addHeader('Cache-Control', 'no-store');
    }
}
