<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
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

    public static function providePasswordStrengthNeedsOnlyCmsAccess(): array
    {
        return [
            'editor' => ['role' => 'editor'],
            'viewer' => ['role' => 'viewer'],
        ];
    }

    #[DataProvider('providePasswordStrengthNeedsOnlyCmsAccess')]
    public function testPasswordStrengthNeedsOnlyCmsAccess(string $role): void
    {
        $this->logInAsRole($role);
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', 'members:password-strength', [
            'password' => SecurityApiTestCase::NEW_PASSWORD,
        ], 'password-strength');
        $this->assertStatus(200, $response);
        $this->assertSame(['score' => 2, 'max' => 4, 'passes' => true], $this->decode($response));
    }

    public function testPasswordStrengthRefusesAMemberWithNoCmsAccess(): void
    {
        $this->logInAs($this->plain);
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', 'members:password-strength', [
            'password' => SecurityApiTestCase::NEW_PASSWORD,
        ], 'password-strength');
        $this->assertSingleError(403, 'forbidden', $response);
    }

    public function testPasswordStrengthForAnEditorNeedsSudoMode(): void
    {
        $this->logInAsRole('editor');
        $response = $this->sendToResource('POST', 'members:password-strength', [
            'password' => SecurityApiTestCase::NEW_PASSWORD,
        ], 'password-strength');
        $this->assertSingleError(403, 'sudo_required', $response);
    }

    public static function providePasswordStrengthNeedsALoginAndTheToken(): array
    {
        return [
            'no token' => [
                'loggedIn' => true,
                'withToken' => false,
                'status' => 403,
                'code' => 'invalid_csrf_token',
            ],
            'anonymous' => [
                'loggedIn' => false,
                'withToken' => true,
                'status' => 401,
                'code' => 'unauthenticated',
            ],
        ];
    }

    #[DataProvider('providePasswordStrengthNeedsALoginAndTheToken')]
    public function testPasswordStrengthNeedsALoginAndTheToken(
        bool $loggedIn,
        bool $withToken,
        int $status,
        string $code
    ): void {
        if ($loggedIn) {
            $this->logInAsRole('editor');
            $this->activateSudoMode();
        } else {
            $this->logOut();
        }
        $body = ['password' => SecurityApiTestCase::NEW_PASSWORD];
        $response = $withToken
            ? $this->sendToResource('POST', 'members:password-strength', $body, 'password-strength')
            : $this->apiRequest('POST', SecurityApiTestCase::ROOT . 'members:password-strength', 'password-strength', $body);
        $this->assertSingleError($status, $code, $response);
    }

    public static function provideMetaCanFlagsEachPasswordOperationWhereItsRouteAnswers(): array
    {
        return [
            'administrator own record' => [
                'actor' => 'administrator',
                'target' => 'self',
                'changePassword' => true,
                'setPassword' => false,
            ],
            'administrator another member' => [
                'actor' => 'administrator',
                'target' => 'plain',
                'changePassword' => false,
                'setPassword' => true,
            ],
            'editor own record' => [
                'actor' => 'editor',
                'target' => 'self',
                'changePassword' => true,
                'setPassword' => false,
            ],
        ];
    }

    #[DataProvider('provideMetaCanFlagsEachPasswordOperationWhereItsRouteAnswers')]
    public function testMetaCanFlagsEachPasswordOperationWhereItsRouteAnswers(
        string $actor,
        string $target,
        bool $changePassword,
        bool $setPassword
    ): void {
        $this->logInAsRole($actor);
        $response = $this->sendToResource('GET', $this->expand("members/{{$target}}"));
        $this->assertStatus(200, $response);
        $can = $this->decode($response)['meta']['can'];
        $this->assertSame($changePassword, $can['change-password']);
        $this->assertSame($setPassword, $can['set-password']);
    }

    public function testListRowsCarryTheSamePasswordFlagsAsTheRecord(): void
    {
        $administrator = $this->logInAsRole('administrator');
        $response = $this->sendToResource('GET', 'members', null, 'paged-list');
        $this->assertStatus(200, $response);
        $items = $this->decode($response)['items'];
        $own = array_values(array_filter($items, fn (array $item) => $item['ID'] === $administrator->ID));
        $other = array_values(array_filter($items, fn (array $item) => $item['ID'] === $this->plain->ID));
        $this->assertCount(1, $own);
        $this->assertCount(1, $other);
        $this->assertTrue($own[0]['meta']['can']['change-password']);
        $this->assertFalse($own[0]['meta']['can']['set-password']);
        $this->assertFalse($other[0]['meta']['can']['change-password']);
        $this->assertTrue($other[0]['meta']['can']['set-password']);
    }

    public static function provideSingleRouteRefusesTheRecordTheOperationDoesNotServe(): array
    {
        return [
            'change-password on another member' => [
                'target' => 'plain',
                'operation' => 'change-password',
                'body' => [
                    'current' => SecurityApiTestCase::PLAIN_PASSWORD,
                    'new' => SecurityApiTestCase::NEW_PASSWORD,
                ],
            ],
            'set-password on the own record' => [
                'target' => 'self',
                'operation' => 'set-password',
                'body' => ['new' => SecurityApiTestCase::NEW_PASSWORD],
            ],
        ];
    }

    #[DataProvider('provideSingleRouteRefusesTheRecordTheOperationDoesNotServe')]
    public function testSingleRouteRefusesTheRecordTheOperationDoesNotServe(
        string $target,
        string $operation,
        array $body
    ): void {
        $administrator = $this->logInAsRole('administrator');
        $this->setPassword($administrator, SecurityApiTestCase::OLD_PASSWORD);
        $this->setPassword($this->plain, SecurityApiTestCase::PLAIN_PASSWORD);
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', $this->expand("members/{{$target}}:$operation"), $body);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertSame('You cannot run this action.', $this->decode($response)['errors'][0]['value']);
        $this->assertTrue($this->passwordIsValid($administrator, SecurityApiTestCase::OLD_PASSWORD));
        $this->assertTrue($this->passwordIsValid($this->plain, SecurityApiTestCase::PLAIN_PASSWORD));
        $this->assertFalse($this->passwordIsValid($administrator, SecurityApiTestCase::NEW_PASSWORD));
        $this->assertFalse($this->passwordIsValid($this->plain, SecurityApiTestCase::NEW_PASSWORD));
    }

    public static function provideBothPasswordBatchesAnswerNotFound(): array
    {
        return [
            'change-password' => [
                'operation' => 'change-password',
                'body' => ['current' => SecurityApiTestCase::OLD_PASSWORD, 'new' => SecurityApiTestCase::NEW_PASSWORD],
            ],
            'set-password' => [
                'operation' => 'set-password',
                'body' => ['new' => SecurityApiTestCase::NEW_PASSWORD],
            ],
        ];
    }

    #[DataProvider('provideBothPasswordBatchesAnswerNotFound')]
    public function testBothPasswordBatchesAnswerNotFound(string $operation, array $body): void
    {
        $administrator = $this->logInAsRole('administrator');
        $this->setPassword($administrator, SecurityApiTestCase::OLD_PASSWORD);
        $this->setPassword($this->plain, SecurityApiTestCase::PLAIN_PASSWORD);
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', "members:$operation", [
            'ids' => [$administrator->ID, $this->plain->ID],
        ] + $body, 'batch-operation-result');
        $this->assertSingleError(404, 'not_found', $response);
        $this->assertSame('The address does not exist.', $this->decode($response)['errors'][0]['value']);
        $this->assertTrue($this->passwordIsValid($administrator, SecurityApiTestCase::OLD_PASSWORD));
        $this->assertTrue($this->passwordIsValid($this->plain, SecurityApiTestCase::PLAIN_PASSWORD));
        $this->assertFalse($this->passwordIsValid($administrator, SecurityApiTestCase::NEW_PASSWORD));
        $this->assertFalse($this->passwordIsValid($this->plain, SecurityApiTestCase::NEW_PASSWORD));
    }

    public function testPasswordStrengthNeedsSudoMode(): void
    {
        $this->logInAsRole('administrator');
        $response = $this->sendToResource('POST', 'members:password-strength', [
            'password' => SecurityApiTestCase::NEW_PASSWORD,
        ], 'password-strength');
        $this->assertSingleError(403, 'sudo_required', $response);
    }

    private function passwordEntry(array $answer): array
    {
        $found = [];
        $pending = $answer['schema']['fields'];
        while ($pending) {
            $candidate = array_shift($pending);
            if ($candidate['name'] === 'Password') {
                $found[] = $candidate;
            }
            array_push($pending, ...($candidate['children'] ?? []));
        }
        $this->assertCount(1, $found);
        return $found[0];
    }

    private function assertNoPasswordEntry(array $answer): void
    {
        $names = array_merge($this->formFieldNames($answer['schema']['fields']), array_column($answer['state']['fields'], 'name'));
        foreach ($names as $name) {
            $this->assertFalse($name === 'Password' || str_starts_with($name, 'Password['));
        }
    }

    public static function provideSavedMemberFormHasThePasswordEntry(): array
    {
        return [
            'administrator own record' => [
                'actor' => 'administrator',
                'target' => 'self',
                'operation' => 'change-password',
            ],
            'editor own record' => [
                'actor' => 'editor',
                'target' => 'self',
                'operation' => 'change-password',
            ],
            'administrator another member' => [
                'actor' => 'administrator',
                'target' => 'plain',
                'operation' => 'set-password',
            ],
            'clerk another member' => [
                'actor' => 'clerk',
                'target' => 'plain',
                'operation' => 'set-password',
            ],
        ];
    }

    #[DataProvider('provideSavedMemberFormHasThePasswordEntry')]
    public function testSavedMemberFormHasThePasswordEntry(string $actor, string $target, string $operation): void
    {
        $this->logInAsRole($actor);
        $response = $this->sendToResource('GET', $this->expand("members/{{$target}}/schema"), null, 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $entry = $this->passwordEntry($answer);
        $this->assertSame('Structural', $entry['schemaType']);
        $this->assertSame('PasswordField', $entry['component']);
        $this->assertSame('SilverStripe\\Admin\\Api\\Fields\\PasswordEntryField', $entry['fieldClass']);
        $this->assertEquals([
            'password' => ['operation' => $operation],
            'helper' => ['kind' => 'password', 'operation' => 'password-strength'],
        ], $entry['data']);
        $this->assertArrayNotHasKey('resource', $entry['data']['helper']);
        $states = array_values(array_filter($answer['state']['fields'], fn (array $item) => $item['id'] === $entry['id']));
        $this->assertCount(1, $states);
        $this->assertNull($states[0]['value']);
    }

    public static function provideFormWithoutAPasswordOperationHasNoPasswordEntry(): array
    {
        return [
            'new member' => [
                'actor' => 'administrator',
                'path' => 'members/new/schema',
                'readOnly' => false,
            ],
            'read-only form' => [
                'actor' => 'clerk',
                'path' => 'members/{boss}/schema',
                'readOnly' => true,
            ],
        ];
    }

    #[DataProvider('provideFormWithoutAPasswordOperationHasNoPasswordEntry')]
    public function testFormWithoutAPasswordOperationHasNoPasswordEntry(string $actor, string $path, bool $readOnly): void
    {
        $this->logInAsRole($actor);
        $response = $this->sendToResource('GET', $this->expand($path), null, 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $this->assertNoPasswordEntry($answer);
        $this->assertSame($readOnly, $this->schemaField($answer, 'FirstName')['readOnly']);
    }

    public static function provideWriteNamingPasswordIsRefused(): array
    {
        return [
            'own record' => [
                'target' => 'self',
            ],
            'another member' => [
                'target' => 'plain',
            ],
        ];
    }

    #[DataProvider('provideWriteNamingPasswordIsRefused')]
    public function testWriteNamingPasswordIsRefused(string $target): void
    {
        $administrator = $this->logInAsRole('administrator');
        $this->setPassword($administrator, SecurityApiTestCase::OLD_PASSWORD);
        $this->setPassword($this->plain, SecurityApiTestCase::PLAIN_PASSWORD);
        $this->activateSudoMode();
        $member = $target === 'self' ? $administrator : $this->plain;
        $firstName = $this->storedMember($member)->FirstName;
        $response = $this->sendToResource('PATCH', "members/$member->ID", [
            'FirstName' => 'Changed',
            'Password' => 'Brand-New-Pass-2026!',
        ]);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Password');
        $this->assertTrue($this->passwordIsValid($administrator, SecurityApiTestCase::OLD_PASSWORD));
        $this->assertTrue($this->passwordIsValid($this->plain, SecurityApiTestCase::PLAIN_PASSWORD));
        $this->assertFalse($this->passwordIsValid($member, 'Brand-New-Pass-2026!'));
        $this->assertSame($firstName, $this->storedMember($member)->FirstName);
    }

    public function testNoMemberResponseHoldsThePasswordKeyOrTheHash(): void
    {
        $administrator = $this->logInAsRole('administrator');
        $this->setPassword($administrator, SecurityApiTestCase::OLD_PASSWORD);
        $this->setPassword($this->plain, SecurityApiTestCase::PLAIN_PASSWORD);
        $secrets = [];
        foreach ([$administrator, $this->plain] as $member) {
            $stored = $this->storedMember($member);
            $this->assertNotSame('', (string) $stored->Password);
            $this->assertNotSame('', (string) $stored->Salt);
            array_push($secrets, $stored->Password, $stored->Salt);
        }
        $records = [];
        foreach ([$administrator, $this->plain] as $member) {
            $record = $this->sendToResource('GET', "members/$member->ID");
            $this->assertStatus(200, $record);
            $records[] = $record;
            $schema = $this->sendToResource('GET', "members/$member->ID/schema", null, 'form-schema');
            $this->assertStatus(200, $schema);
            foreach ($this->decode($schema)['state']['fields'] as $entry) {
                if ($entry['name'] === 'Password') {
                    $this->assertNull($entry['value']);
                }
            }
            $records[] = $schema;
        }
        $list = $this->sendToResource('GET', 'members', null, 'paged-list');
        $this->assertStatus(200, $list);
        foreach ($this->decode($list)['items'] as $item) {
            $this->assertArrayNotHasKey('Password', $item);
        }
        $this->activateSudoMode();
        $set = $this->sendToResource('POST', "members/{$this->plain->ID}:set-password", ['new' => SecurityApiTestCase::NEW_PASSWORD]);
        $this->assertStatus(200, $set);
        $stored = $this->storedMember($this->plain);
        array_push($secrets, $stored->Password, $stored->Salt);
        foreach ([$records[0], $records[2], $set] as $record) {
            $this->assertArrayNotHasKey('Password', $this->decode($record));
        }
        foreach ([...$records, $list, $set] as $response) {
            foreach ($secrets as $secret) {
                $this->assertStringNotContainsString($secret, (string) $response->getBody());
            }
        }
    }

    public function testFormWithThePasswordEntryHasNoRequiresPasswordChangeOnNextLoginField(): void
    {
        $this->logInAsRole('administrator');
        $response = $this->sendToResource('GET', "members/{$this->plain->ID}/schema", null, 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $this->assertSame(['operation' => 'set-password'], $this->passwordEntry($answer)['data']['password']);
        $this->assertNotContains('RequiresPasswordChangeOnNextLogin', $this->formFieldNames($answer['schema']['fields']));
        $this->assertNotContains('RequiresPasswordChangeOnNextLogin', array_column($answer['state']['fields'], 'name'));
    }

    public function testPatchNamingRequiresPasswordChangeOnNextLoginIsRefused(): void
    {
        $this->logInAsRole('administrator');
        $this->activateSudoMode();
        $response = $this->sendToResource('PATCH', "members/{$this->plain->ID}", [
            'RequiresPasswordChangeOnNextLogin' => true,
        ]);
        $this->assertSingleError(422, 'field_not_writable', $response, 'RequiresPasswordChangeOnNextLogin');
        $this->assertNull($this->storedMember($this->plain)->PasswordExpiry);
    }

    public function testNewMemberFormKeepsTheRequiresPasswordChangeOnNextLoginField(): void
    {
        $this->logInAsRole('administrator');
        $response = $this->sendToResource('GET', 'members/new/schema', null, 'form-schema');
        $this->assertStatus(200, $response);
        $field = $this->schemaField($this->decode($response), 'RequiresPasswordChangeOnNextLogin');
        $this->assertSame('Boolean', $field['schemaType']);
        $this->assertFalse($field['readOnly']);
    }

    public static function providePasswordBatchAnswersNotFoundWithoutSudoMode(): array
    {
        return static::provideBothPasswordBatchesAnswerNotFound();
    }

    #[DataProvider('providePasswordBatchAnswersNotFoundWithoutSudoMode')]
    public function testPasswordBatchAnswersNotFoundWithoutSudoMode(string $operation, array $body): void
    {
        $this->logInAsRole('administrator');
        $this->setPassword($this->plain, SecurityApiTestCase::PLAIN_PASSWORD);
        $response = $this->sendToResource('POST', "members:$operation", [
            'ids' => [$this->plain->ID],
        ] + $body, 'batch-operation-result');
        $this->assertSingleError(404, 'not_found', $response);
        $this->assertTrue($this->passwordIsValid($this->plain, SecurityApiTestCase::PLAIN_PASSWORD));
    }

    public function testOnlyTheUnlockEntryIsBatchable(): void
    {
        $registry = OperationRegistry::singleton();
        $this->assertSame(
            ['change-password' => false, 'set-password' => false, 'unlock' => true],
            [
                'change-password' => $registry->findRecordOperation('change-password', Member::class)->isBatchable(),
                'set-password' => $registry->findRecordOperation('set-password', Member::class)->isBatchable(),
                'unlock' => $registry->findRecordOperation('unlock', Member::class)->isBatchable(),
            ]
        );
    }
}
