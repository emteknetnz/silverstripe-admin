<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Security\Member;
use SilverStripe\Security\Validation\RulesPasswordValidator;

class PasswordMessagesTest extends SecurityApiTestCase
{
    public static function provideTwoBrokenRulesGiveTwoErrorItems(): array
    {
        return [
            'change-password on the own record' => [
                'target' => 'self',
                'operation' => 'change-password',
                'body' => ['current' => SecurityApiTestCase::OLD_PASSWORD, 'new' => 'abc'],
                'oldPassword' => SecurityApiTestCase::OLD_PASSWORD,
            ],
            'set-password on another member' => [
                'target' => 'plain',
                'operation' => 'set-password',
                'body' => ['new' => 'abc'],
                'oldPassword' => SecurityApiTestCase::PLAIN_PASSWORD,
            ],
        ];
    }

    #[DataProvider('provideTwoBrokenRulesGiveTwoErrorItems')]
    public function testTwoBrokenRulesGiveTwoErrorItems(
        string $target,
        string $operation,
        array $body,
        string $oldPassword
    ): void {
        $administrator = $this->logInAsRole('administrator');
        $this->setPassword($administrator, SecurityApiTestCase::OLD_PASSWORD);
        $this->setPassword($this->plain, SecurityApiTestCase::PLAIN_PASSWORD);
        Member::set_password_validator(RulesPasswordValidator::create()->setMinLength(20)->setMinTestScore(4));
        $this->activateSudoMode();
        $member = $target === 'self' ? $administrator : $this->plain;
        $response = $this->sendToResource('POST', "members/$member->ID:$operation", $body);
        $this->assertStatus(422, $response);
        $this->assertEquals([
            [
                'type' => 'error',
                'code' => 'validation_failed',
                'value' => 'Password is too short, it must be 20 or more characters long',
                'field' => 'new',
            ],
            [
                'type' => 'error',
                'code' => 'validation_failed',
                'value' => 'Please increase password strength by adding some of the following characters: '
                    . 'uppercase, digits, punctuation',
                'field' => 'new',
            ],
        ], $this->decode($response)['errors']);
        $this->assertTrue($this->passwordIsValid($member, $oldPassword));
        $this->assertFalse($this->passwordIsValid($member, 'abc'));
    }
}
