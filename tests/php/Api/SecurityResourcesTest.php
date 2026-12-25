<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;
use SilverStripe\Security\PermissionRole;
use SilverStripe\SessionManager\Models\LoginSession;

class SecurityResourcesTest extends SecurityApiTestCase
{
    private const CLASSES = [
        'members' => Member::class,
        'groups' => Group::class,
        'permission-roles' => PermissionRole::class,
    ];

    public static function provideRead(): array
    {
        $rows = [];
        $answers = [
            'administrator' => [
                ['members', 200, ''],
                ['members/{plain}', 200, ''],
                ['members/{self}', 200, ''],
                ['groups', 200, ''],
                ['groups/{group}', 200, ''],
                ['permission-roles', 200, ''],
                ['permission-roles/{role}', 200, ''],
            ],
            'editor' => [
                ['members', 403, 'forbidden'],
                ['members/{self}', 200, ''],
                ['members/{plain}', 404, 'not_found'],
                ['groups', 403, 'forbidden'],
                ['groups/{group}', 404, 'not_found'],
                ['permission-roles', 403, 'forbidden'],
                ['permission-roles/{role}', 404, 'not_found'],
            ],
        ];
        $answers['viewer'] = $answers['editor'];
        foreach ($answers as $role => $list) {
            foreach ($list as [$url, $status, $code]) {
                $rows["$role $url"] = ['role' => $role, 'url' => $url, 'status' => $status, 'code' => $code];
            }
        }
        return $rows;
    }

    #[DataProvider('provideRead')]
    public function testRead(string $role, string $url, int $status, string $code): void
    {
        $this->logInAsRole($role);
        $isList = !str_contains($url, '/');
        $response = $this->sendToResource('GET', $this->expand($url), null, $isList ? 'paged-list' : 'record');
        if ($status !== 200) {
            $this->assertSingleError($status, $code, $response);
            return;
        }
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $resource = strstr($url, '/', true) ?: $url;
        if ($isList) {
            $expectedID = (int) $this->expand(['members' => '{plain}', 'groups' => '{group}', 'permission-roles' => '{role}'][$resource]);
            $this->assertContains($expectedID, array_column($body['items'], 'ID'));
            return;
        }
        $this->assertSame((int) substr($this->expand($url), strlen($resource) + 1), $body['ID']);
        $this->assertSame(SecurityResourcesTest::CLASSES[$resource], $body['meta']['className']);
    }

    public static function providePatch(): array
    {
        return [
            'administrator member' => [
                'role' => 'administrator',
                'url' => 'members/{plain}',
                'body' => ['FirstName' => 'Renamed'],
                'status' => 200,
                'code' => '',
            ],
            'administrator group' => [
                'role' => 'administrator',
                'url' => 'groups/{group}',
                'body' => ['Title' => 'Renamed Group'],
                'status' => 200,
                'code' => '',
            ],
            'administrator role' => [
                'role' => 'administrator',
                'url' => 'permission-roles/{role}',
                'body' => ['Title' => 'Renamed Role'],
                'status' => 200,
                'code' => '',
            ],
            'editor own member' => [
                'role' => 'editor',
                'url' => 'members/{self}',
                'body' => ['FirstName' => 'Renamed'],
                'status' => 200,
                'code' => '',
            ],
            'editor other member' => [
                'role' => 'editor',
                'url' => 'members/{plain}',
                'body' => ['FirstName' => 'Renamed'],
                'status' => 404,
                'code' => 'not_found',
            ],
            'editor group' => [
                'role' => 'editor',
                'url' => 'groups/{group}',
                'body' => ['Title' => 'Renamed Group'],
                'status' => 404,
                'code' => 'not_found',
            ],
            'editor role' => [
                'role' => 'editor',
                'url' => 'permission-roles/{role}',
                'body' => ['Title' => 'Renamed Role'],
                'status' => 404,
                'code' => 'not_found',
            ],
            'viewer own member' => [
                'role' => 'viewer',
                'url' => 'members/{self}',
                'body' => ['FirstName' => 'Renamed'],
                'status' => 200,
                'code' => '',
            ],
            'viewer other member' => [
                'role' => 'viewer',
                'url' => 'members/{plain}',
                'body' => ['FirstName' => 'Renamed'],
                'status' => 404,
                'code' => 'not_found',
            ],
        ];
    }

    #[DataProvider('providePatch')]
    public function testPatch(string $role, string $url, array $body, int $status, string $code): void
    {
        $this->logInAsRole($role);
        $this->activateSudoMode();
        $response = $this->sendToResource('PATCH', $this->expand($url), $body);
        $key = array_key_first($body);
        if ($status === 200) {
            $this->assertStatus(200, $response);
            $decoded = $this->decode($response);
            $this->assertSame($body[$key], $decoded[$key]);
            $stored = SecurityResourcesTest::CLASSES[strstr($url, '/', true)]::get()->byID($decoded['ID']);
            $this->assertSame($body[$key], $stored->$key);
            return;
        }
        $this->assertSingleError($status, $code, $response);
        $this->assertSame('Plain', Member::get()->byID($this->plain->ID)->FirstName);
        $this->assertSame('Plain Group', Group::get()->byID($this->plainGroup->ID)->Title);
        $this->assertSame('Writers Role', PermissionRole::get()->byID($this->writersRole->ID)->Title);
    }

    public static function provideCreateWithNoClassName(): array
    {
        $bodies = [
            'members' => ['FirstName' => 'New', 'Surname' => 'Person', 'Email' => 'new-person@example.com'],
            'groups' => ['Title' => 'Authors'],
            'permission-roles' => ['Title' => 'Reviewers'],
        ];
        $rows = [];
        foreach (['administrator' => 201, 'editor' => 403, 'viewer' => 403] as $role => $status) {
            foreach ($bodies as $resource => $body) {
                $rows["$role $resource"] = [
                    'role' => $role,
                    'resource' => $resource,
                    'body' => $body,
                    'status' => $status,
                ];
            }
        }
        return $rows;
    }

    #[DataProvider('provideCreateWithNoClassName')]
    public function testCreateWithNoClassName(string $role, string $resource, array $body, int $status): void
    {
        $this->logInAsRole($role);
        $this->activateSudoMode();
        $response = $this->sendToResource('POST', $resource, $body);
        $class = SecurityResourcesTest::CLASSES[$resource];
        $key = $resource === 'members' ? 'Email' : 'Title';
        if ($status === 201) {
            $this->assertStatus(201, $response);
            $decoded = $this->decode($response);
            $this->assertStringEndsWith(SecurityApiTestCase::ROOT . "$resource/{$decoded['ID']}", $response->getHeader('Location'));
            $this->assertSame($class, $decoded['meta']['className']);
            $this->assertSame($body[$key], $class::get()->byID($decoded['ID'])->$key);
            return;
        }
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertNull(Member::get()->find('Email', 'new-person@example.com'));
        $this->assertNull(Group::get()->find('Title', 'Authors'));
        $this->assertNull(PermissionRole::get()->find('Title', 'Reviewers'));
    }

    public static function provideDelete(): array
    {
        return [
            'administrator member' => ['role' => 'administrator', 'url' => 'members/{plain}', 'status' => 204, 'code' => ''],
            'administrator group' => ['role' => 'administrator', 'url' => 'groups/{group}', 'status' => 204, 'code' => ''],
            'administrator role' => ['role' => 'administrator', 'url' => 'permission-roles/{role}', 'status' => 204, 'code' => ''],
            'administrator self' => ['role' => 'administrator', 'url' => 'members/{self}', 'status' => 403, 'code' => 'forbidden'],
            'editor self' => ['role' => 'editor', 'url' => 'members/{self}', 'status' => 403, 'code' => 'forbidden'],
            'editor other member' => ['role' => 'editor', 'url' => 'members/{plain}', 'status' => 404, 'code' => 'not_found'],
            'editor group' => ['role' => 'editor', 'url' => 'groups/{group}', 'status' => 404, 'code' => 'not_found'],
            'viewer self' => ['role' => 'viewer', 'url' => 'members/{self}', 'status' => 403, 'code' => 'forbidden'],
            'viewer role' => ['role' => 'viewer', 'url' => 'permission-roles/{role}', 'status' => 404, 'code' => 'not_found'],
        ];
    }

    #[DataProvider('provideDelete')]
    public function testDelete(string $role, string $url, int $status, string $code): void
    {
        $this->logInAsRole($role);
        $this->activateSudoMode();
        $expanded = $this->expand($url);
        $response = $this->sendToResource('DELETE', $expanded);
        [$resource, $id] = explode('/', $expanded);
        $exists = SecurityResourcesTest::CLASSES[$resource]::get()->byID($id) !== null;
        if ($status === 204) {
            $this->assertStatus(204, $response);
            $this->assertSame('', (string) $response->getBody());
            $this->assertFalse($exists);
            return;
        }
        $this->assertSingleError($status, $code, $response);
        $this->assertTrue($exists);
    }

    public static function provideWriteWithoutSudoMode(): array
    {
        return [
            'patch member' => ['method' => 'PATCH', 'url' => 'members/{plain}', 'body' => ['FirstName' => 'No']],
            'patch group' => ['method' => 'PATCH', 'url' => 'groups/{group}', 'body' => ['Title' => 'No']],
            'patch role' => ['method' => 'PATCH', 'url' => 'permission-roles/{role}', 'body' => ['Title' => 'No']],
            'post group' => ['method' => 'POST', 'url' => 'groups', 'body' => ['Title' => 'No']],
            'delete member' => ['method' => 'DELETE', 'url' => 'members/{plain}', 'body' => null],
        ];
    }

    #[DataProvider('provideWriteWithoutSudoMode')]
    public function testWriteWithoutSudoMode(string $method, string $url, ?array $body): void
    {
        $this->logInAsRole('administrator');
        $response = $this->sendToResource($method, $this->expand($url), $body);
        $this->assertSingleError(403, 'sudo_required', $response);
        $this->assertSame('Plain', Member::get()->byID($this->plain->ID)->FirstName);
        $this->assertSame('Plain Group', Group::get()->byID($this->plainGroup->ID)->Title);
        $this->assertSame('Writers Role', PermissionRole::get()->byID($this->writersRole->ID)->Title);
        $this->assertNull(Group::get()->find('Title', 'No'));
        $this->assertNotNull(Member::get()->byID($this->plain->ID));
    }

    public function testMemberRecordAndFormNeverCarryThePassword(): void
    {
        $this->setPassword($this->plain, SecurityApiTestCase::OLD_PASSWORD);
        $this->logInAsRole('administrator');
        $record = $this->sendToResource('GET', "members/{$this->plain->ID}");
        $this->assertStatus(200, $record);
        $this->assertArrayNotHasKey('Password', $this->decode($record));
        $schema = $this->sendToResource('GET', "members/{$this->plain->ID}/schema", null, 'form-schema');
        $this->assertStatus(200, $schema);
        $this->assertFormHasNoPasswordField($this->decode($schema));
        $this->logInAsRole('editor');
        $record = $this->sendToResource('GET', "members/{$this->actor->ID}");
        $this->assertStatus(200, $record);
        $this->assertArrayNotHasKey('Password', $this->decode($record));
        $schema = $this->sendToResource('GET', "members/{$this->actor->ID}/schema", null, 'form-schema');
        $this->assertStatus(200, $schema);
        $this->assertFormHasNoPasswordField($this->decode($schema));
    }

    public function testWriteThatSendsPasswordIsRefused(): void
    {
        $this->setPassword($this->plain, SecurityApiTestCase::OLD_PASSWORD);
        $this->logInAsRole('administrator');
        $this->activateSudoMode();
        $patch = $this->sendToResource('PATCH', "members/{$this->plain->ID}", [
            'FirstName' => 'Changed',
            'Password' => 'Brand-New-Pass-2026!',
        ]);
        $this->assertSingleError(422, 'field_not_writable', $patch, 'Password');
        $this->assertSame('Plain', Member::get()->byID($this->plain->ID)->FirstName);
        $this->assertTrue($this->passwordIsValid($this->plain, SecurityApiTestCase::OLD_PASSWORD));
        $this->assertFalse($this->passwordIsValid($this->plain, 'Brand-New-Pass-2026!'));
        $post = $this->sendToResource('POST', 'members', [
            'FirstName' => 'New',
            'Email' => 'with-password@example.com',
            'Password' => 'Brand-New-Pass-2026!',
        ]);
        $this->assertSingleError(422, 'field_not_writable', $post, 'Password');
        $this->assertNull(Member::get()->find('Email', 'with-password@example.com'));
    }

    public function testUserWithoutEditPermissionsHasNoGroupsOrPermissions(): void
    {
        $this->logInAsRole('clerk');
        $this->activateSudoMode();
        $member = $this->sendToResource('GET', "members/{$this->plain->ID}");
        $this->assertStatus(200, $member);
        $this->assertArrayNotHasKey('Groups', $this->decode($member));
        $group = $this->sendToResource('GET', "groups/{$this->plainGroup->ID}");
        $this->assertStatus(200, $group);
        $this->assertArrayNotHasKey('Permissions', $this->decode($group));
        $groups = $this->sendToResource('PATCH', "members/{$this->plain->ID}", ['Groups' => [$this->plainGroup->ID]]);
        $this->assertSingleError(422, 'field_not_writable', $groups, 'Groups');
        $this->assertSame([], $this->storedGroupIDs($this->plain));
        $permissions = $this->sendToResource('PATCH', "groups/{$this->plainGroup->ID}", ['Permissions' => ['CMS_ACCESS_CMSMain']]);
        $this->assertSingleError(422, 'field_not_writable', $permissions, 'Permissions');
        $this->assertSame(['CMS_ACCESS_CMSMain'], $this->storedPermissionCodes($this->plainGroup));
    }

    public function testUserWithoutAdminCannotPutAMemberInAnAdminGroup(): void
    {
        $this->logInAsRole('manager');
        $this->activateSudoMode();
        $refused = $this->sendToResource('PATCH', "members/{$this->plain->ID}", ['Groups' => [$this->bossGroup->ID]]);
        $this->assertSingleError(422, 'value_not_allowed', $refused, 'Groups');
        $this->assertSame([], $this->storedGroupIDs($this->plain));
        $allowed = $this->sendToResource('PATCH', "members/{$this->plain->ID}", ['Groups' => [$this->plainGroup->ID]]);
        $this->assertStatus(200, $allowed);
        $this->assertSame([$this->plainGroup->ID], $this->decode($allowed)['Groups']);
        $this->assertSame([$this->plainGroup->ID], $this->storedGroupIDs($this->plain));
    }

    public function testReadonlyFieldOfTheMemberFormIsRefused(): void
    {
        $this->plainGroup->Members()->add($this->plain);
        $this->logInAsRole('administrator');
        $this->activateSudoMode();
        $response = $this->sendToResource('PATCH', "members/{$this->plain->ID}", [
            'FirstName' => 'Changed',
            'Permissions' => ['CMS_ACCESS_CMSMain'],
        ]);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Permissions');
        $this->assertSame('Plain', Member::get()->byID($this->plain->ID)->FirstName);
    }

    public function testGroupRolesIsAListOfRoleIDs(): void
    {
        $this->logInAsRole('administrator');
        $this->activateSudoMode();
        $response = $this->sendToResource('PATCH', "groups/{$this->plainGroup->ID}", ['Roles' => [$this->writersRole->ID]]);
        $this->assertStatus(200, $response);
        $this->assertSame([$this->writersRole->ID], $this->decode($response)['Roles']);
        $stored = Group::get()->byID($this->plainGroup->ID)->Roles()->column('ID');
        $this->assertSame([$this->writersRole->ID], array_map('intval', $stored));
    }

    public function testApiRootListsTheMemberOperations(): void
    {
        $this->logInAsRole('administrator');
        $response = $this->send('GET', 'admin/api', null, 'api-root');
        $this->assertStatus(200, $response);
        $modules = $this->decode($response)['modules'];
        $this->assertArrayHasKey('framework', $modules);
        $resources = $modules['framework']['resources'];
        $operations = $resources['members']['operations'];
        sort($operations);
        $this->assertSame(['change-password', 'set-password', 'unlock'], $operations);
        $this->assertSame([['name' => 'password-strength', 'needsBody' => true]], $resources['members']['collectionOperations']);
        foreach (['groups', 'permission-roles'] as $name) {
            $this->assertSame([], $resources[$name]['operations']);
            $this->assertSame([], $resources[$name]['collectionOperations']);
        }
        $this->logInAsRole('editor');
        $response = $this->send('GET', 'admin/api', null, 'api-root');
        $this->assertStatus(200, $response);
        $resources = $this->decode($response)['modules']['framework']['resources'] ?? [];
        foreach (['members', 'groups', 'permission-roles'] as $name) {
            $this->assertArrayNotHasKey($name, $resources);
        }
    }

    public function testMetaCanHoldsAFlagPerMemberOperation(): void
    {
        $this->logInAsRole('administrator');
        $response = $this->sendToResource('GET', "members/{$this->plain->ID}");
        $this->assertStatus(200, $response);
        $can = $this->decode($response)['meta']['can'];
        $this->assertFalse($can['change-password']);
        $this->assertTrue($can['set-password']);
        $this->assertTrue($can['unlock']);
        $this->assertArrayNotHasKey('password-strength', $can);
        $this->logInAsRole('clerk');
        $response = $this->sendToResource('GET', "members/{$this->boss->ID}");
        $this->assertStatus(200, $response);
        $can = $this->decode($response)['meta']['can'];
        $this->assertFalse($can['edit']);
        $this->assertFalse($can['change-password']);
        $this->assertFalse($can['set-password']);
        $this->assertFalse($can['unlock']);
    }

    public function testMemberFormHasNoUnsupportedFieldAndNoPermissionsField(): void
    {
        LoginSession::create(['MemberID' => $this->plain->ID, 'LastAccessed' => DBDatetime::now()->getValue()])->write();
        $this->logInAsRole('administrator');
        $urls = ["members/{$this->actor->ID}/schema", "members/{$this->plain->ID}/schema", 'members/new/schema'];
        foreach (['administrator', 'editor'] as $role) {
            if ($role === 'editor') {
                $this->logInAsRole('editor');
                $urls = ["members/{$this->actor->ID}/schema"];
            }
            foreach ($urls as $url) {
                $response = $this->sendToResource('GET', $url, null, 'form-schema');
                $this->assertStatus(200, $response);
                $answer = $this->decode($response);
                $this->assertArrayNotHasKey('warnings', $answer['meta'] ?? []);
                $fields = $this->flattenFields($answer['schema']['fields']);
                foreach ($fields as $field) {
                    $this->assertNotSame('ApiUnsupportedField', $field['component'] ?? null);
                    $this->assertArrayNotHasKey('unsupported', $field['data'] ?? []);
                    $this->assertFalse(
                        rtrim($field['name'], '[]') === 'Permissions' && $field['schemaType'] !== 'Structural'
                    );
                }
            }
        }
    }

    public function testMemberWriteNamingPermissionsIsRefused(): void
    {
        $this->logInAsRole('administrator');
        $this->activateSudoMode();
        $patch = $this->sendToResource('PATCH', "members/{$this->plain->ID}", [
            'FirstName' => 'Changed',
            'Permissions' => ['ADMIN'],
        ]);
        $this->assertSingleError(422, 'field_not_writable', $patch, 'Permissions');
        $post = $this->sendToResource('POST', 'members', ['Email' => 'perm@example.com', 'Permissions' => []]);
        $this->assertSingleError(422, 'field_not_writable', $post, 'Permissions');
        $this->assertSame('Plain', Member::get()->byID($this->plain->ID)->FirstName);
        $this->assertNull(Member::get()->find('Email', 'perm@example.com'));
        $this->assertSame(['CMS_ACCESS_CMSMain'], Permission::get()->filter('GroupID', $this->plainGroup->ID)->column('Code'));
    }

    private function flattenFields(array $fields): array
    {
        $flat = [];
        foreach ($fields as $field) {
            $flat[] = $field;
            array_push($flat, ...$this->flattenFields($field['children'] ?? []));
        }
        return $flat;
    }
}
