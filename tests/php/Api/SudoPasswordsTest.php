<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Security\Member;
use SilverStripe\Security\MemberAuthenticator\MemberAuthenticator;
use SilverStripe\Security\Validation\RulesPasswordValidator;
use stdClass;

class SudoPasswordsTest extends ApiTestCase
{
    private int $adminID = 0;

    private int $editorID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $admin = Member::get()->filter('Email', 'admin@example.com')->first();
        $editor = Member::get()->filter('Email', 'editor@example.com')->first();
        $admin->Password = 'Admin-Right-Pass-1';
        $admin->write();
        $editor->Password = 'Editor-Old-Pass-1';
        $editor->write();
        $this->adminID = $admin->ID;
        $this->editorID = $editor->ID;
    }

    public function testSudoModeIsInactiveAfterPlainLogIn(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('framework/sudo-mode');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['active' => false], json_decode($response->getBody(), true));
    }

    public function testRightPasswordActivatesSudoMode(): void
    {
        $this->actAs('admin');
        $post = $this->apiPost('framework/sudo-mode', ['password' => 'Admin-Right-Pass-1']);
        $this->assertSame(204, $post->getStatusCode());
        $this->assertSame('', $post->getBody());
        $get = $this->apiGet('framework/sudo-mode');
        $this->assertSame(200, $get->getStatusCode());
        $this->assertSame(['active' => true], json_decode($get->getBody(), true));
    }

    public static function provideWrongPasswordIsRefused(): array
    {
        return [
            'wrong' => ['body' => ['password' => 'Not-The-Password-1']],
            'empty' => ['body' => ['password' => '']],
            'missing' => ['body' => new stdClass()],
        ];
    }

    #[DataProvider('provideWrongPasswordIsRefused')]
    public function testWrongPasswordIsRefused(array|object $body): void
    {
        $this->actAs('admin');
        $this->assertApiError($this->apiPost('framework/sudo-mode', $body), 422, 'validation_failed', 'password');
        $this->assertSame(['active' => false], json_decode($this->apiGet('framework/sudo-mode')->getBody(), true));
    }

    public function testSudoModePostWithoutCsrfHeaderIsRefused(): void
    {
        $this->actAs('admin');
        $this->assertApiError($this->apiPost('framework/sudo-mode', ['password' => 'Admin-Right-Pass-1'], false), 403, 'invalid_csrf_token');
        $this->assertSame(['active' => false], json_decode($this->apiGet('framework/sudo-mode')->getBody(), true));
    }

    public function testAnonymousSudoModeGetIsUnauthenticated(): void
    {
        $this->assertApiError($this->apiGet('framework/sudo-mode'), 401, 'unauthenticated');
    }

    public function testMemberPatchWithoutSudoModeIsRefused(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("framework/members/{$this->editorID}", ['FirstName' => 'Changed']);
        $this->assertApiError($response, 403, 'sudo_required');
        $this->assertSame('editor', Member::get()->byID($this->editorID)->FirstName);
    }

    public function testMemberPatchWithSudoModeSucceeds(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPatch("framework/members/{$this->editorID}", ['FirstName' => 'Changed']);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Changed', Member::get()->byID($this->editorID)->FirstName);
    }

    public function testMemberReadNeedsNoSudoMode(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("framework/members/{$this->editorID}");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->editorID, json_decode($response->getBody(), true)['ID'] ?? null);
    }

    public function testChangePasswordOnOwnRecord(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $body = ['current' => 'Admin-Right-Pass-1', 'new' => 'Admin-New-Pass-2'];
        $response = $this->apiPost("framework/members/{$this->adminID}:change-password", $body);
        $decoded = json_decode($response->getBody(), true);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->adminID, $decoded['ID'] ?? null);
        $this->assertArrayNotHasKey('Password', $decoded);
        $this->assertStringNotContainsString('Admin-New-Pass-2', $response->getBody());
        $this->assertTrue($this->passwordChecksOut($this->adminID, 'Admin-New-Pass-2'));
        $this->assertFalse($this->passwordChecksOut($this->adminID, 'Admin-Right-Pass-1'));
    }

    public function testChangePasswordWithWrongCurrentPassword(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $body = ['current' => 'Wrong-Pass-9', 'new' => 'Admin-New-Pass-2'];
        $this->assertApiError($this->apiPost("framework/members/{$this->adminID}:change-password", $body), 422, 'validation_failed', 'current');
        $this->assertTrue($this->passwordChecksOut($this->adminID, 'Admin-Right-Pass-1'));
    }

    public function testChangePasswordOnAnotherMemberIsForbidden(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $body = ['current' => 'Editor-Old-Pass-1', 'new' => 'Editor-New-Pass-2'];
        $this->assertApiError($this->apiPost("framework/members/{$this->editorID}:change-password", $body), 403, 'forbidden');
        $this->assertTrue($this->passwordChecksOut($this->editorID, 'Editor-Old-Pass-1'));
    }

    public function testSetPasswordOnAnotherMember(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $body = ['new' => 'Editor-New-Pass-2', 'requireChange' => true];
        $response = $this->apiPost("framework/members/{$this->editorID}:set-password", $body);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->editorID, json_decode($response->getBody(), true)['ID'] ?? null);
        $this->assertStringNotContainsString('Editor-New-Pass-2', $response->getBody());
        $this->assertTrue($this->passwordChecksOut($this->editorID, 'Editor-New-Pass-2'));
        $this->assertFalse($this->passwordChecksOut($this->editorID, 'Editor-Old-Pass-1'));
        $this->assertTrue((bool) Member::get()->byID($this->editorID)->RequiresPasswordChangeOnNextLogin);
    }

    public function testSetPasswordOnOwnRecordIsForbidden(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost("framework/members/{$this->adminID}:set-password", ['new' => 'Admin-New-Pass-2']);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertTrue($this->passwordChecksOut($this->adminID, 'Admin-Right-Pass-1'));
    }

    public static function providePasswordActionNeedsSudoMode(): array
    {
        return [
            'set-password' => [
                'memberRole' => 'editor',
                'action' => 'set-password',
                'body' => ['new' => 'Some-New-Pass-2'],
                'oldPassword' => 'Editor-Old-Pass-1',
            ],
            'change-password' => [
                'memberRole' => 'admin',
                'action' => 'change-password',
                'body' => ['current' => 'Admin-Right-Pass-1', 'new' => 'Some-New-Pass-2'],
                'oldPassword' => 'Admin-Right-Pass-1',
            ],
        ];
    }

    #[DataProvider('providePasswordActionNeedsSudoMode')]
    public function testPasswordActionNeedsSudoMode(string $memberRole, string $action, array $body, string $oldPassword): void
    {
        $this->actAs('admin');
        $targetID = $memberRole === 'admin' ? $this->adminID : $this->editorID;
        $this->assertApiError($this->apiPost("framework/members/$targetID:$action", $body), 403, 'sudo_required');
        $this->assertTrue($this->passwordChecksOut($targetID, $oldPassword));
    }

    public function testPasswordActionWithUnknownKeyIsRefused(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $body = ['new' => 'Editor-New-Pass-2', 'Email' => 'changed@example.com'];
        $this->assertApiError($this->apiPost("framework/members/{$this->editorID}:set-password", $body), 422, 'field_not_writable', 'Email');
        $this->assertTrue($this->passwordChecksOut($this->editorID, 'Editor-Old-Pass-1'));
        $this->assertSame('editor@example.com', Member::get()->byID($this->editorID)->Email);
    }

    public function testNewPasswordFailingValidatorIsRefused(): void
    {
        Member::set_password_validator(RulesPasswordValidator::create()->setMinLength(12));
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost("framework/members/{$this->editorID}:set-password", ['new' => 'Short-1']);
        $this->assertApiError($response, 422, 'validation_failed', 'new');
        $this->assertTrue($this->passwordChecksOut($this->editorID, 'Editor-Old-Pass-1'));
    }

    private function passwordChecksOut(int $memberID, string $password): bool
    {
        $member = Member::get()->byID($memberID);
        return (new MemberAuthenticator())->checkPassword($member, $password)->isValid();
    }
}
