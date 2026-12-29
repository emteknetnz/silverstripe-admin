<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Forms\HTMLEditor\HTMLEditorConfig;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\PermissionRole;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\Validation\EntropyPasswordValidator;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;

/**
 * Records the fixtures of the security screens from the real Member, Group and PermissionRole classes, with
 * SS_CONTRACT_RECORD=1. Run on a built tree.
 */
class SecurityFixturesTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $fixture_file = 'SecurityFixturesTest.yml';

    private const ROOT = 'admin/api/framework/';

    private const PASSWORD = 'Admin-Pass-2026!x';

    private Member $administrator;

    private array $editorConfigs = [];

    protected function setUp(): void
    {
        parent::setUp();
        DBDatetime::set_mock_now('2000-01-01 00:00:00');
        $this->excludeTestOnlySubclasses();
        $this->administrator = $this->objFromFixture(Member::class, 'administrator');
        $this->administrator->Password = SecurityFixturesTest::PASSWORD;
        $this->administrator->write();
        $this->logInAs($this->administrator);
        // The group form offers a choice of editor configs, and an earlier test can register a second one
        foreach (array_keys(HTMLEditorConfig::get_available_configs_map()) as $identifier) {
            if ($identifier !== 'cms') {
                $this->editorConfigs[$identifier] = HTMLEditorConfig::get($identifier);
                HTMLEditorConfig::set_config($identifier);
            }
        }
    }

    protected function tearDown(): void
    {
        foreach ($this->editorConfigs as $identifier => $config) {
            HTMLEditorConfig::set_config($identifier, $config);
        }
        parent::tearDown();
    }

    private function send(string $method, string $path, string $schema, ?array $body, ?string $fixture): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest(
            $method,
            SecurityFixturesTest::ROOT . $path,
            $schema,
            $body,
            ['X-SecurityID' => 'jig-token'],
            fixture: $fixture
        );
    }

    private function read(string $path, string $schema, ?string $fixture): array
    {
        $response = $this->send('GET', $path, $schema, null, $fixture);
        $this->assertStatus(200, $response);
        return json_decode((string) $response->getBody(), true);
    }

    /**
     * @return array<int, array>
     */
    private function walkFields(array $fields): array
    {
        $all = [];
        foreach ($fields as $field) {
            $all[] = $field;
            $all = array_merge($all, $this->walkFields($field['children'] ?? []));
        }
        return $all;
    }

    private function passwordOperation(array $answer): string
    {
        $entries = array_values(array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => $field['name'] === 'Password'
        ));
        $this->assertCount(1, $entries);
        return $entries[0]['data']['password']['operation'];
    }

    private function errorOf(HTTPResponse $response, int $status, string $field): void
    {
        $this->assertStatus($status, $response);
        $errors = json_decode((string) $response->getBody(), true)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($field, $errors[0]['field']);
    }

    public function testFormSchemaSecurityGroup(): void
    {
        $child = $this->objFromFixture(Group::class, 'child');
        $answer = $this->read("groups/{$child->ID}/schema", 'form-schema', 'security-group');
        $this->assertNotEmpty($answer['schema']['fields']);
    }

    public function testFormSchemaSecurityRole(): void
    {
        $role = $this->objFromFixture(PermissionRole::class, 'writers');
        $answer = $this->read("permission-roles/{$role->ID}/schema", 'form-schema', 'security-role');
        $this->assertNotEmpty($answer['schema']['fields']);
    }

    public function testFormSchemaSecurityMember(): void
    {
        $plain = $this->objFromFixture(Member::class, 'plain');
        $answer = $this->read("members/{$plain->ID}/schema", 'form-schema', 'security-member');
        $this->assertSame('set-password', $this->passwordOperation($answer));
    }

    public function testFormSchemaSecurityMemberSelf(): void
    {
        $answer = $this->read("members/{$this->administrator->ID}/schema", 'form-schema', 'security-member-self');
        $this->assertSame('change-password', $this->passwordOperation($answer));
    }

    public function testErrorSecuritySetPasswordInvalid(): void
    {
        Member::set_password_validator(EntropyPasswordValidator::create());
        $plain = $this->objFromFixture(Member::class, 'plain');
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
        $response = $this->send('POST', "members/{$plain->ID}:set-password", 'error', ['new' => 'Weak-Pass-1'], 'security-set-password-invalid');
        $this->errorOf($response, 422, 'new');
    }

    public function testErrorSecurityChangePasswordCurrent(): void
    {
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
        $body = ['current' => 'Not-The-Password-1!', 'new' => 'Brand-New-Pass-2026!'];
        $response = $this->send('POST', "members/{$this->administrator->ID}:change-password", 'error', $body, 'security-change-password-current');
        $this->errorOf($response, 422, 'current');
    }

    public function testPasswordStrengthSecurity(): void
    {
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
        $response = $this->send('POST', 'members:password-strength', 'password-strength', ['password' => 'Brand-New-Pass-2026!'], 'security');
        $this->assertStatus(200, $response);
        $this->assertSame(4, json_decode((string) $response->getBody(), true)['max']);
    }
}
