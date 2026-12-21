<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Security\Member;
use SilverStripe\Security\MemberPassword;
use SilverStripe\Security\Validation\EntropyPasswordValidator;
use stdClass;

class PasswordOperationsTest extends SecurityApiTestCase
{
    private function useWeakPasswordValidator(): void
    {
        Member::set_password_validator(EntropyPasswordValidator::create());
    }

    private function storedMember(Member $member): Member
    {
        return Member::get()->byID($member->ID);
    }

    public function testChangePasswordChangesTheOwnPassword(): void
    {
        $editor = $this->logInAsRole('editor');
        $editor->Password = SecurityApiTestCase::OLD_PASSWORD;
        $editor->AutoLoginHash = 'abc123';
        $editor->write();
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', "members/$editor->ID:change-password", [
            'current' => SecurityApiTestCase::OLD_PASSWORD,
            'new' => SecurityApiTestCase::NEW_PASSWORD,
        ]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame($editor->ID, $body['ID']);
        $this->assertArrayNotHasKey('Password', $body);
        $this->assertTrue($this->passwordIsValid($editor, SecurityApiTestCase::NEW_PASSWORD));
        $this->assertFalse($this->passwordIsValid($editor, SecurityApiTestCase::OLD_PASSWORD));
        $this->assertNull($this->storedMember($editor)->AutoLoginHash);
        $this->assertEmailSent('jig-editor@example.com');
    }

    public static function provideChangePasswordRefusalsLeaveThePasswordAsItWas(): array
    {
        return [
            'another member' => [
                'target' => 'plain',
                'body' => ['current' => SecurityApiTestCase::OLD_PASSWORD, 'new' => SecurityApiTestCase::NEW_PASSWORD],
                'status' => 403,
                'code' => 'forbidden',
                'field' => null,
            ],
            'wrong current' => [
                'target' => 'self',
                'body' => ['current' => 'Wrong-Pass-2026!x', 'new' => SecurityApiTestCase::NEW_PASSWORD],
                'status' => 422,
                'code' => 'validation_failed',
                'field' => 'current',
            ],
            'missing current' => [
                'target' => 'self',
                'body' => ['new' => SecurityApiTestCase::NEW_PASSWORD],
                'status' => 422,
                'code' => 'validation_failed',
                'field' => 'current',
            ],
            'weak new' => [
                'target' => 'self',
                'body' => ['current' => SecurityApiTestCase::OLD_PASSWORD, 'new' => SecurityApiTestCase::WEAK_PASSWORD],
                'status' => 422,
                'code' => 'validation_failed',
                'field' => 'new',
            ],
            'other key' => [
                'target' => 'self',
                'body' => [
                    'current' => SecurityApiTestCase::OLD_PASSWORD,
                    'new' => SecurityApiTestCase::NEW_PASSWORD,
                    'requireChange' => true,
                ],
                'status' => 422,
                'code' => 'field_not_writable',
                'field' => 'requireChange',
            ],
        ];
    }

    #[DataProvider('provideChangePasswordRefusalsLeaveThePasswordAsItWas')]
    public function testChangePasswordRefusalsLeaveThePasswordAsItWas(
        string $target,
        array $body,
        int $status,
        string $code,
        ?string $field
    ): void {
        $administrator = $this->logInAsRole('administrator');
        $this->setPassword($administrator, SecurityApiTestCase::OLD_PASSWORD);
        $this->setPassword($this->plain, SecurityApiTestCase::PLAIN_PASSWORD);
        $this->useWeakPasswordValidator();
        $this->activateSudoMode();
        $id = $target === 'self' ? $administrator->ID : $this->plain->ID;
        $this->assertSingleError($status, $code, $this->sendToResource('POST', "members/$id:change-password", $body), $field);
        $this->assertTrue($this->passwordIsValid($administrator, SecurityApiTestCase::OLD_PASSWORD));
        $this->assertTrue($this->passwordIsValid($this->plain, SecurityApiTestCase::PLAIN_PASSWORD));
        foreach ([SecurityApiTestCase::NEW_PASSWORD, SecurityApiTestCase::WEAK_PASSWORD] as $password) {
            $this->assertFalse($this->passwordIsValid($administrator, $password));
            $this->assertFalse($this->passwordIsValid($this->plain, $password));
        }
    }

    public static function provideSetPasswordSetsAnotherMembersPassword(): array
    {
        return [
            'no requireChange' => ['body' => ['new' => SecurityApiTestCase::NEW_PASSWORD], 'expired' => false],
            'requireChange false' => [
                'body' => ['new' => SecurityApiTestCase::NEW_PASSWORD, 'requireChange' => false],
                'expired' => false,
            ],
            'requireChange true' => [
                'body' => ['new' => SecurityApiTestCase::NEW_PASSWORD, 'requireChange' => true],
                'expired' => true,
            ],
        ];
    }

    #[DataProvider('provideSetPasswordSetsAnotherMembersPassword')]
    public function testSetPasswordSetsAnotherMembersPassword(array $body, bool $expired): void
    {
        $this->logInAsRole('administrator');
        $this->setPassword($this->plain, SecurityApiTestCase::PLAIN_PASSWORD);
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', "members/{$this->plain->ID}:set-password", $body);
        $this->assertStatus(200, $response);
        $this->assertSame($this->plain->ID, $this->decode($response)['ID']);
        $this->assertTrue($this->passwordIsValid($this->plain, SecurityApiTestCase::NEW_PASSWORD));
        $this->assertFalse($this->passwordIsValid($this->plain, SecurityApiTestCase::PLAIN_PASSWORD));
        $this->assertSame($expired, $this->storedMember($this->plain)->PasswordExpiry !== null);
    }

    public function testSetPasswordWorksForANonAdministratorWhoCanEditTheMember(): void
    {
        $this->logInAsRole('clerk');
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', "members/{$this->plain->ID}:set-password", [
            'new' => SecurityApiTestCase::NEW_PASSWORD,
        ]);
        $this->assertStatus(200, $response);
        $this->assertTrue($this->passwordIsValid($this->plain, SecurityApiTestCase::NEW_PASSWORD));
    }

    public static function provideSetPasswordRefusalsLeaveThePasswordAsItWas(): array
    {
        $new = ['new' => SecurityApiTestCase::NEW_PASSWORD];
        return [
            'own record' => [
                'actor' => 'administrator',
                'target' => 'self',
                'body' => $new,
                'status' => 403,
                'code' => 'forbidden',
                'field' => null,
            ],
            'cannot edit an administrator' => [
                'actor' => 'clerk',
                'target' => 'boss',
                'body' => $new,
                'status' => 403,
                'code' => 'forbidden',
                'field' => null,
            ],
            'cannot view the member' => [
                'actor' => 'editor',
                'target' => 'plain',
                'body' => $new,
                'status' => 404,
                'code' => 'not_found',
                'field' => null,
            ],
            'current is not a key' => [
                'actor' => 'administrator',
                'target' => 'plain',
                'body' => ['current' => 'x'] + $new,
                'status' => 422,
                'code' => 'field_not_writable',
                'field' => 'current',
            ],
            'weak new' => [
                'actor' => 'administrator',
                'target' => 'plain',
                'body' => ['new' => SecurityApiTestCase::WEAK_PASSWORD],
                'status' => 422,
                'code' => 'validation_failed',
                'field' => 'new',
            ],
        ];
    }

    #[DataProvider('provideSetPasswordRefusalsLeaveThePasswordAsItWas')]
    public function testSetPasswordRefusalsLeaveThePasswordAsItWas(
        string $actor,
        string $target,
        array $body,
        int $status,
        string $code,
        ?string $field
    ): void {
        $administrator = $this->logInAsRole('administrator');
        $this->setPassword($administrator, SecurityApiTestCase::OLD_PASSWORD);
        $this->setPassword($this->plain, SecurityApiTestCase::PLAIN_PASSWORD);
        $this->setPassword($this->boss, SecurityApiTestCase::BOSS_PASSWORD);
        $this->useWeakPasswordValidator();
        $acting = $this->logInAsRole($actor);
        $this->activateSudoMode();
        $id = ['self' => $acting->ID, 'plain' => $this->plain->ID, 'boss' => $this->boss->ID][$target];
        $this->assertSingleError($status, $code, $this->sendToResource('POST', "members/$id:set-password", $body), $field);
        $this->assertTrue($this->passwordIsValid($administrator, SecurityApiTestCase::OLD_PASSWORD));
        $this->assertTrue($this->passwordIsValid($this->plain, SecurityApiTestCase::PLAIN_PASSWORD));
        $this->assertTrue($this->passwordIsValid($this->boss, SecurityApiTestCase::BOSS_PASSWORD));
        $this->assertNull($this->storedMember($this->plain)->PasswordExpiry);
    }

    public function testBothPasswordOperationsNeedSudoMode(): void
    {
        $administrator = $this->logInAsRole('administrator');
        $this->setPassword($administrator, SecurityApiTestCase::OLD_PASSWORD);
        $this->setPassword($this->plain, SecurityApiTestCase::PLAIN_PASSWORD);
        $change = $this->sendToResource('POST', "members/$administrator->ID:change-password", [
            'current' => SecurityApiTestCase::OLD_PASSWORD,
            'new' => SecurityApiTestCase::NEW_PASSWORD,
        ]);
        $this->assertSingleError(403, 'sudo_required', $change);
        $set = $this->sendToResource('POST', "members/{$this->plain->ID}:set-password", [
            'new' => SecurityApiTestCase::NEW_PASSWORD,
        ]);
        $this->assertSingleError(403, 'sudo_required', $set);
        $this->assertTrue($this->passwordIsValid($administrator, SecurityApiTestCase::OLD_PASSWORD));
        $this->assertTrue($this->passwordIsValid($this->plain, SecurityApiTestCase::PLAIN_PASSWORD));
    }

    private function lock(Member $member): void
    {
        $member->FailedLoginCount = 5;
        $member->LockedOutUntil = '2030-01-01 00:00:00';
        $member->write();
    }

    public function testUnlockClearsTheFailedLoginCountAndTheLockOutTime(): void
    {
        $this->lock($this->plain);
        $this->logInAsRole('administrator');
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', "members/{$this->plain->ID}:unlock", new stdClass());
        $this->assertStatus(200, $response);
        $this->assertSame($this->plain->ID, $this->decode($response)['ID']);
        $stored = $this->storedMember($this->plain);
        $this->assertSame(0, (int) $stored->FailedLoginCount);
        $this->assertNull($stored->LockedOutUntil);
    }

    public function testUserWithoutAdminCannotUnlockAnAdministrator(): void
    {
        $this->lock($this->boss);
        $this->logInAsRole('clerk');
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', "members/{$this->boss->ID}:unlock", new stdClass());
        $this->assertSingleError(403, 'forbidden', $response);
        $stored = $this->storedMember($this->boss);
        $this->assertSame(5, (int) $stored->FailedLoginCount);
        $this->assertSame('2030-01-01 00:00:00', $stored->LockedOutUntil);
    }

    public function testBatchUnlockUnlocksTheMembersTheUserCanEdit(): void
    {
        $this->lock($this->plain);
        $this->lock($this->boss);
        $this->logInAsRole('clerk');
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', 'members:unlock', ['ids' => [$this->plain->ID, $this->boss->ID]], 'batch-operation-result');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertCount(1, $body['items']);
        $this->assertSame($this->plain->ID, $body['items'][0]['ID']);
        $this->assertSame([], $body['removed']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame($this->boss->ID, $body['errors'][0]['id']);
        $this->assertSame('forbidden', $body['errors'][0]['code']);
        $plain = $this->storedMember($this->plain);
        $this->assertSame(0, (int) $plain->FailedLoginCount);
        $this->assertNull($plain->LockedOutUntil);
        $boss = $this->storedMember($this->boss);
        $this->assertSame(5, (int) $boss->FailedLoginCount);
        $this->assertSame('2030-01-01 00:00:00', $boss->LockedOutUntil);
    }

    public function testBatchUnlockNeedsSudoMode(): void
    {
        $this->lock($this->plain);
        $this->logInAsRole('administrator');
        $response = $this->sendToResource('POST', 'members:unlock', ['ids' => [$this->plain->ID]], 'batch-operation-result');
        $this->assertSingleError(403, 'sudo_required', $response);
        $this->assertSame(5, (int) $this->storedMember($this->plain)->FailedLoginCount);
    }

    public static function providePasswordStrengthScoresAPasswordAndStoresNothing(): array
    {
        return [
            'weak' => [
                'password' => SecurityApiTestCase::WEAK_PASSWORD,
                'expected' => ['score' => 1, 'max' => 4, 'passes' => false],
            ],
            'medium' => [
                'password' => SecurityApiTestCase::NEW_PASSWORD,
                'expected' => ['score' => 2, 'max' => 4, 'passes' => true],
            ],
            'strong' => [
                'password' => 'Tr0ub4dor&3-Gleaming-Kettle-77',
                'expected' => ['score' => 4, 'max' => 4, 'passes' => true],
            ],
        ];
    }

    #[DataProvider('providePasswordStrengthScoresAPasswordAndStoresNothing')]
    public function testPasswordStrengthScoresAPasswordAndStoresNothing(string $password, array $expected): void
    {
        $this->logInAsRole('administrator');
        $this->activateSudoMode();
        $members = Member::get()->count();
        $passwords = MemberPassword::get()->count();
        $response = $this->sendToResource('POST', 'members:password-strength', ['password' => $password], 'password-strength');
        $this->assertStatus(200, $response);
        $this->assertSame($expected, $this->decode($response));
        $this->assertSame($members, Member::get()->count());
        $this->assertSame($passwords, MemberPassword::get()->count());
    }

    public static function providePasswordStrengthRefusesAMissingOrNonStringPassword(): array
    {
        return [
            'missing' => ['body' => new stdClass()],
            'number' => ['body' => ['password' => 123]],
            'null' => ['body' => ['password' => null]],
            'list' => ['body' => ['password' => ['a']]],
        ];
    }

    #[DataProvider('providePasswordStrengthRefusesAMissingOrNonStringPassword')]
    public function testPasswordStrengthRefusesAMissingOrNonStringPassword(array|object $body): void
    {
        $this->logInAsRole('administrator');
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', 'members:password-strength', $body, 'password-strength');
        $this->assertSingleError(422, 'validation_failed', $response, 'password');
    }

    public function testPasswordStrengthNeedsTheUserToViewMembers(): void
    {
        $this->logInAsRole('editor');
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', 'members:password-strength', [
            'password' => SecurityApiTestCase::NEW_PASSWORD,
        ], 'password-strength');
        $this->assertSingleError(403, 'forbidden', $response);
    }

    public function testPasswordStrengthNeedsSudoMode(): void
    {
        $this->logInAsRole('administrator');
        $response = $this->sendToResource('POST', 'members:password-strength', [
            'password' => SecurityApiTestCase::NEW_PASSWORD,
        ], 'password-strength');
        $this->assertSingleError(403, 'sudo_required', $response);
    }
}
