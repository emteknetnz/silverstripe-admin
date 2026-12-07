<?php

namespace SilverStripe\Admin\Tests\Api;

use OTPHP\TOTP;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\MFA\BackupCode\Method as BackupCodeMethod;
use SilverStripe\MFA\Model\RegisteredMethod;
use SilverStripe\MFA\Service\Notification;
use SilverStripe\Security\Member;
use SilverStripe\TOTP\Method as TotpMethod;
use stdClass;

class MfaApiTest extends ApiTestCase
{
    private const ITEM_KEYS = ['Created', 'ID', 'isBackupMethod', 'isDefault', 'name', 'urlSegment'];

    private int $adminID = 0;

    private int $editorID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(Notification::class, 'enabled', false);
        $this->adminID = Member::get()->filter('Email', 'admin@example.com')->first()->ID;
        $this->editorID = Member::get()->filter('Email', 'editor@example.com')->first()->ID;
    }

    public function testStartThenFinishWithValidCodeStoresOneDefaultMethod(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $start = $this->apiPost('mfa/registered-methods:start-registration', ['method' => 'totp']);
        $startBody = $this->decode($start);
        $this->assertSame(200, $start->getStatusCode());
        $this->assertSame('totp', $startBody['method'] ?? null);
        foreach (['enabled', 'uri', 'code', 'codeLength'] as $key) {
            $this->assertArrayHasKey($key, $startBody['data'] ?? []);
        }
        $this->assertIsString($startBody['data']['code']);
        $this->assertNotSame('', $startBody['data']['code']);
        $this->assertSame(6, $startBody['data']['codeLength']);
        $code = TOTP::create($startBody['data']['code'])->now();
        $finish = $this->apiPost('mfa/registered-methods:finish-registration', ['method' => 'totp', 'code' => $code]);
        $item = $this->decode($finish);
        $this->assertSame(201, $finish->getStatusCode());
        $this->assertSame(self::ITEM_KEYS, $this->sortedKeys($item));
        $this->assertSame('totp', $item['urlSegment']);
        $this->assertSame('Authenticator app', $item['name']);
        $this->assertTrue($item['isDefault']);
        $this->assertFalse($item['isBackupMethod']);
        $this->assertIsInt($item['ID']);
        $this->assertGreaterThan(0, $item['ID']);
        $this->assertSame(1, RegisteredMethod::get()->filter('MemberID', $this->adminID)->count());
        $this->assertSame((string) $item['ID'], (string) Member::get()->byID($this->adminID)->DefaultRegisteredMethodID);
    }

    public function testListAfterRegistrationHasItemAndNeverMethodData(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $item = $this->registerTotp();
        $response = $this->apiGet('mfa/registered-methods', ['filter' => ['MemberID' => $this->adminID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $body['items'] ?? []);
        $this->assertSame(self::ITEM_KEYS, $this->sortedKeys($body['items'][0]));
        $this->assertSame($item['ID'], $body['items'][0]['ID']);
        $this->assertTrue($body['items'][0]['isDefault']);
        $this->assertSame(1, $body['total'] ?? null);
        $this->assertStringNotContainsString('"Data"', $response->getBody());
        $stored = RegisteredMethod::get()->byID($item['ID'])->Data;
        $this->assertNotSame('', (string) $stored);
        $this->assertStringNotContainsString((string) $stored, $response->getBody());
    }

    public function testSecondFinishAfterSuccessfulOneHasNoRegistration(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $secret = $this->startTotp();
        $this->finishTotp($secret);
        $second = $this->finishTotp($secret);
        $this->assertApiError($second, 409, 'no_registration');
        $this->assertSame(1, RegisteredMethod::get()->filter('MemberID', $this->adminID)->count());
    }

    public function testWrongCodeIsRefusedOnCodeFieldAndStoresNothing(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $secret = $this->startTotp();
        $valid = TOTP::create($secret)->now();
        $wrong = sprintf('%06d', ((int) $valid + 1) % 1000000);
        $response = $this->apiPost('mfa/registered-methods:finish-registration', ['method' => 'totp', 'code' => $wrong]);
        $this->assertApiError($response, 422, 'validation_failed', 'code');
        $this->assertSame(0, RegisteredMethod::get()->filter('MemberID', $this->adminID)->count());
        $this->assertSame('0', (string) Member::get()->byID($this->adminID)->DefaultRegisteredMethodID);
    }

    public function testFinishWithNoStartHasNoRegistration(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost('mfa/registered-methods:finish-registration', ['method' => 'totp', 'code' => '123456']);
        $this->assertApiError($response, 409, 'no_registration');
        $this->assertSame(0, RegisteredMethod::get()->filter('MemberID', $this->adminID)->count());
    }

    public function testStartWithoutSudoModeIsRefusedAndStartsNothing(): void
    {
        $this->actAs('admin');
        $start = $this->apiPost('mfa/registered-methods:start-registration', ['method' => 'totp']);
        $this->assertApiError($start, 403, 'sudo_required');
        $this->activateSudoMode();
        $finish = $this->apiPost('mfa/registered-methods:finish-registration', ['method' => 'totp', 'code' => '123456']);
        $this->assertApiError($finish, 409, 'no_registration');
    }

    public function testStartWithUnknownMethodIsRefusedOnMethodField(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost('mfa/registered-methods:start-registration', ['method' => 'no-such-method']);
        $this->assertApiError($response, 422, 'validation_failed', 'method');
    }

    public function testEditorListingAdminMethodsGetsEmptyList(): void
    {
        $this->createMethod($this->adminID, TotpMethod::class);
        $this->actAs('editor');
        $response = $this->apiGet('mfa/registered-methods', ['filter' => ['MemberID' => $this->adminID]]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $this->decode($response)['items'] ?? null);
    }

    public function testAdministratorListsAnotherMembersMethodsWithoutTheirData(): void
    {
        $method = $this->createMethod($this->editorID, TotpMethod::class, '{"secret":"editor-secret-marker"}');
        $editor = Member::get()->byID($this->editorID);
        $editor->DefaultRegisteredMethodID = $method->ID;
        $editor->write();
        $this->actAs('admin');
        $response = $this->apiGet('mfa/registered-methods', ['filter' => ['MemberID' => $this->editorID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $body['items'] ?? []);
        $item = $body['items'][0];
        $this->assertSame($method->ID, $item['ID']);
        $this->assertSame(self::ITEM_KEYS, $this->sortedKeys($item));
        $this->assertSame('totp', $item['urlSegment']);
        $this->assertTrue($item['isDefault']);
        $this->assertFalse($item['isBackupMethod']);
        $this->assertStringNotContainsString('editor-secret-marker', $response->getBody());
    }

    public function testListWithoutMemberFilterIsRefused(): void
    {
        $this->actAs('admin');
        $this->assertApiError($this->apiGet('mfa/registered-methods'), 400, 'invalid_filter');
    }

    public function testDeletingOwnMethodRemovesIt(): void
    {
        $method = $this->createMethod($this->adminID, TotpMethod::class);
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiDelete("mfa/registered-methods/{$method->ID}");
        $this->assertSame(204, $response->getStatusCode());
        $this->assertSame('', $response->getBody());
        $this->assertNull(RegisteredMethod::get()->byID($method->ID));
    }

    public function testDeletingAnotherMembersMethodGivesSame404AsMissing(): void
    {
        $method = $this->createMethod($this->editorID, TotpMethod::class);
        $missingID = RegisteredMethod::get()->max('ID') + 1000;
        $this->actAs('admin');
        $this->activateSudoMode();
        $first = $this->apiDelete("mfa/registered-methods/{$method->ID}");
        $second = $this->apiDelete("mfa/registered-methods/$missingID");
        $this->assertApiError($first, 404, 'not_found');
        $this->assertApiError($second, 404, 'not_found');
        $this->assertSame($first->getBody(), $second->getBody());
        $this->assertNotNull(RegisteredMethod::get()->byID($method->ID));
    }

    public function testDeletingOwnMethodWithoutSudoModeIsRefused(): void
    {
        $method = $this->createMethod($this->adminID, TotpMethod::class);
        $this->actAs('admin');
        $response = $this->apiDelete("mfa/registered-methods/{$method->ID}");
        $this->assertApiError($response, 403, 'sudo_required');
        $this->assertNotNull(RegisteredMethod::get()->byID($method->ID));
    }

    public function testSetDefaultChangesMembersDefaultMethod(): void
    {
        $totp = $this->createMethod($this->adminID, TotpMethod::class);
        $backup = $this->createMethod($this->adminID, BackupCodeMethod::class);
        $admin = Member::get()->byID($this->adminID);
        $admin->DefaultRegisteredMethodID = $totp->ID;
        $admin->write();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost("mfa/registered-methods/{$backup->ID}:set-default", new stdClass());
        $item = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(self::ITEM_KEYS, $this->sortedKeys($item));
        $this->assertSame($backup->ID, $item['ID']);
        $this->assertTrue($item['isDefault']);
        $this->assertSame('backup-codes', $item['urlSegment']);
        $this->assertTrue($item['isBackupMethod']);
        $this->assertSame((string) $backup->ID, (string) Member::get()->byID($this->adminID)->DefaultRegisteredMethodID);
    }

    public function testMemberSchemaHoldsMfaLayoutEntry(): void
    {
        $this->actAs('admin');
        foreach ([$this->adminID, $this->editorID] as $memberID) {
            $response = $this->apiGet("framework/members/$memberID/schema", [], ['X-Formschema-Request' => 'schema']);
            $body = $this->decode($response);
            $this->assertSame(200, $response->getStatusCode());
            $fields = $this->findFields($body['schema']['fields'] ?? [], 'MFASettings');
            $this->assertCount(1, $fields);
            $this->assertSame('Structural', $fields[0]['schemaType'] ?? null);
            $this->assertSame(['layout' => ['member' => $memberID]], $fields[0]['data'] ?? null);
        }
        $record = $this->apiGet("framework/members/{$this->adminID}");
        $this->assertSame(200, $record->getStatusCode());
        $this->assertArrayNotHasKey('MFASettings', $this->decode($record));
    }

    public function testUserWhoMayNotViewMfaConfigGetsNoLayoutEntry(): void
    {
        $this->logInWithPermission('CMS_ACCESS_SecurityAdmin');
        $response = $this->apiGet("framework/members/{$this->editorID}/schema", [], ['X-Formschema-Request' => 'schema']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(0, $this->findFields($body['schema']['fields'] ?? [], 'MFASettings'));
    }

    public function testResetMfaByAdministratorInSudoModeSendsResetEmail(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost("framework/members/{$this->editorID}:reset-mfa", new stdClass());
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->editorID, $this->decode($response)['ID'] ?? null);
        $this->assertEmailSent('editor@example.com', null, 'Reset your account');
        $this->assertNotEmpty(Member::get()->byID($this->editorID)->AccountResetHash);
    }

    public function testResetMfaWithoutAdministerPermissionIsForbidden(): void
    {
        $this->logInWithPermission('CMS_ACCESS_SecurityAdmin');
        $this->activateSudoMode();
        $response = $this->apiPost("framework/members/{$this->editorID}:reset-mfa", new stdClass());
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertFalse((bool) $this->findEmail('editor@example.com', null, 'Reset your account'));
        $this->assertEmpty(Member::get()->byID($this->editorID)->AccountResetHash);
    }

    public function testResetMfaWithoutSudoModeIsRefused(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("framework/members/{$this->editorID}:reset-mfa", new stdClass());
        $this->assertApiError($response, 403, 'sudo_required');
        $this->assertFalse((bool) $this->findEmail('editor@example.com', null, 'Reset your account'));
    }

    public function testPlainResourceHandlerRouteStillAnswers(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('session-manager/login-sessions', ['filter' => ['MemberID' => $this->adminID]]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertIsArray($this->decode($response)['items'] ?? null);
    }

    public function testBatchOnServedClassIsNotTakenByResourceHandlerSplit(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost('framework/members:set-password', ['ids' => []]);
        $this->assertApiError($response, 422, 'validation_failed', 'ids');
    }

    private function createMethod(int $memberID, string $methodClass, string $data = '{"secret":"stored-secret-value"}'): RegisteredMethod
    {
        $method = RegisteredMethod::create(['MethodClassName' => $methodClass, 'Data' => $data, 'MemberID' => $memberID]);
        $method->write();
        return $method;
    }

    private function startTotp(): string
    {
        $start = $this->apiPost('mfa/registered-methods:start-registration', ['method' => 'totp']);
        $this->assertSame(200, $start->getStatusCode());
        return (string) ($this->decode($start)['data']['code'] ?? '');
    }

    private function finishTotp(string $secret): HTTPResponse
    {
        $code = TOTP::create($secret)->now();
        return $this->apiPost('mfa/registered-methods:finish-registration', ['method' => 'totp', 'code' => $code]);
    }

    private function registerTotp(): array
    {
        $response = $this->finishTotp($this->startTotp());
        $this->assertSame(201, $response->getStatusCode());
        return $this->decode($response);
    }

    private function sortedKeys(array $item): array
    {
        $keys = array_keys($item);
        sort($keys);
        return $keys;
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }

    private function findFields(array $fields, string $name): array
    {
        $found = [];
        foreach ($fields as $field) {
            if (($field['name'] ?? null) === $name) {
                $found[] = $field;
            }
            $found = array_merge($found, $this->findFields($field['children'] ?? [], $name));
        }
        return $found;
    }
}
