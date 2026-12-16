<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;
use SilverStripe\Security\PasswordEncryptor;
use SilverStripe\Security\PermissionRole;
use SilverStripe\Security\PermissionRoleCode;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;

abstract class SecurityApiTestCase extends ApiTestCase
{
    protected $usesDatabase = true;

    protected const OLD_PASSWORD = 'Old-Pass-2026!x';

    protected const PLAIN_PASSWORD = 'Plain-Pass-2026!x';

    protected const BOSS_PASSWORD = 'Boss-Pass-2026!x';

    protected const NEW_PASSWORD = 'Sudo-Pass-2026!x';

    protected const WEAK_PASSWORD = 'Weak-Pass-1';

    protected const ROOT = 'admin/api/framework/';

    protected Member $plain;

    protected Member $boss;

    protected Group $plainGroup;

    protected Group $bossGroup;

    protected PermissionRole $writersRole;

    protected ?Member $actor = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->excludeTestOnlySubclasses();
        $this->plain = Member::create(['FirstName' => 'Plain', 'Email' => 'plain@example.com']);
        $this->plain->write();
        $this->bossGroup = Group::create(['Title' => 'Bosses']);
        $this->bossGroup->write();
        Permission::grant($this->bossGroup->ID, 'ADMIN');
        $this->boss = Member::create(['FirstName' => 'Boss', 'Email' => 'boss@example.com']);
        $this->boss->write();
        $this->bossGroup->Members()->add($this->boss);
        $this->plainGroup = Group::create(['Title' => 'Plain Group']);
        $this->plainGroup->write();
        Permission::grant($this->plainGroup->ID, 'CMS_ACCESS_CMSMain');
        $this->writersRole = PermissionRole::create(['Title' => 'Writers Role']);
        $this->writersRole->write();
        PermissionRoleCode::create(['RoleID' => $this->writersRole->ID, 'Code' => 'CMS_ACCESS_CMSMain'])->write();
    }

    /**
     * A test run's manifest holds the TestOnly subclasses of Member that framework's own tests declare, so the real entries
     * would see several creatable classes. Each real entry keeps its place and gains an exclude for them.
     */
    private function excludeTestOnlySubclasses(): void
    {
        $entries = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($entries as $index => $entry) {
            $entries[$index]['exclude'] = array_values(array_filter(
                ClassInfo::subclassesFor($entry['class'], false),
                fn (string $class) => is_a($class, TestOnly::class, true)
            ));
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $entries);
    }

    protected function createGroup(string $title, array $codes, ?Group $parent = null): Group
    {
        $group = Group::create(['Title' => $title, 'ParentID' => $parent?->ID ?? 0]);
        $group->write();
        foreach ($codes as $code) {
            Permission::grant($group->ID, $code);
        }
        return $group;
    }

    protected function createMemberInGroup(string $email, array $codes): Member
    {
        $group = $this->createGroup(ucfirst(strstr($email, '@', true)) . ' Group', $codes);
        $member = Member::create(['FirstName' => strstr($email, '@', true), 'Email' => $email]);
        $member->write();
        $group->Members()->add($member);
        return $member;
    }

    protected function logInAsRole(string $role): Member
    {
        if ($role === 'clerk') {
            $this->actor = Member::get()->find('Email', 'clerk@example.com')
                ?? $this->createMemberInGroup('clerk@example.com', ['CMS_ACCESS_SecurityAdmin']);
            $this->logInAs($this->actor);
        } elseif ($role === 'manager') {
            $this->actor = Member::get()->find('Email', 'manager@example.com')
                ?? $this->createMemberInGroup('manager@example.com', ['CMS_ACCESS_SecurityAdmin', 'EDIT_PERMISSIONS']);
            $this->logInAs($this->actor);
        } else {
            $this->actAs($role);
            $this->actor = Member::get()->find('Email', 'jig-' . ($role === 'administrator' ? 'admin' : $role) . '@example.com');
            $this->assertNotNull($this->actor);
        }
        return $this->actor;
    }

    protected function activateSudoMode(): void
    {
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
    }

    protected function setPassword(Member $member, string $password): void
    {
        $member->Password = $password;
        $member->write();
    }

    protected function passwordIsValid(Member $member, string $password): bool
    {
        $stored = Member::get()->byID($member->ID);
        return PasswordEncryptor::create_for_algorithm($stored->PasswordEncryption)
            ->check($stored->Password, $password, $stored->Salt, $stored);
    }

    protected function send(
        string $method,
        string $url,
        array|object|null $body = null,
        string $schema = 'record',
        array $headers = []
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $headers = array_merge(['X-SecurityID' => 'jig-token'], $headers);
        return $this->apiRequest($method, $url, $schema, $body, $headers);
    }

    protected function sendToResource(
        string $method,
        string $path,
        array|object|null $body = null,
        string $schema = 'record'
    ): HTTPResponse {
        return $this->send($method, SecurityApiTestCase::ROOT . $path, $body, $schema);
    }

    protected function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    protected function assertSingleError(int $status, string $code, HTTPResponse $response, ?string $field = null): void
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        if ($field === null) {
            $this->assertArrayNotHasKey('field', $errors[0]);
        } else {
            $this->assertSame($field, $errors[0]['field']);
        }
    }

    /**
     * Replaces the {self}, {plain}, {boss}, {group} and {role} placeholders with record IDs.
     */
    protected function expand(string $template): string
    {
        return strtr($template, [
            '{self}' => (string) $this->actor?->ID,
            '{plain}' => (string) $this->plain->ID,
            '{boss}' => (string) $this->boss->ID,
            '{group}' => (string) $this->plainGroup->ID,
            '{role}' => (string) $this->writersRole->ID,
        ]);
    }

    protected function storedGroupIDs(Member $member): array
    {
        return array_map('intval', Member::get()->byID($member->ID)->DirectGroups()->column('ID'));
    }

    protected function storedPermissionCodes(Group $group): array
    {
        $codes = Permission::get()->filter('GroupID', $group->ID)->column('Code');
        sort($codes);
        return $codes;
    }

    protected function formFieldNames(array $fields): array
    {
        $names = [];
        foreach ($fields as $field) {
            $names[] = $field['name'];
            $names = array_merge($names, $this->formFieldNames($field['children'] ?? []));
        }
        return $names;
    }

    protected function assertFormHasNoPasswordField(array $answer): void
    {
        $names = array_merge(
            $this->formFieldNames($answer['schema']['fields']),
            array_column($answer['state']['fields'], 'name')
        );
        foreach ($names as $name) {
            $this->assertFalse($name === 'Password' || str_starts_with($name, 'Password['), $name);
        }
    }

    /**
     * The data field of the schema that the name gives, not a tab of the same name: the group form has a Permissions
     * tab that holds the Permissions field.
     */
    protected function schemaField(array $schemaAnswer, string $name): array
    {
        $pending = $schemaAnswer['schema']['fields'];
        while ($pending) {
            $candidate = array_shift($pending);
            if (rtrim($candidate['name'], '[]') === $name && $candidate['schemaType'] !== 'Structural') {
                return $candidate;
            }
            array_push($pending, ...($candidate['children'] ?? []));
        }
        $this->fail("The form schema has no field $name");
    }

    protected function stateEntry(array $schemaAnswer, string $name): array
    {
        $id = $this->schemaField($schemaAnswer, $name)['id'];
        foreach ($schemaAnswer['state']['fields'] as $entry) {
            if ($entry['id'] === $id) {
                return $entry;
            }
        }
        $this->fail("The form schema has no state entry for $name");
    }
}
