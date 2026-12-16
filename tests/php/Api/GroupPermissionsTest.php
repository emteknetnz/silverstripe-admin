<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Security\Group;
use SilverStripe\Security\PermissionRole;
use SilverStripe\Security\PermissionRoleCode;

class GroupPermissionsTest extends SecurityApiTestCase
{
    private Group $parentGroup;

    private Group $childGroup;

    private PermissionRole $reportsRole;

    private function createInheritanceGroups(): void
    {
        $this->parentGroup = $this->createGroup('Parent Group', ['CMS_ACCESS_AssetAdmin']);
        $this->reportsRole = PermissionRole::create(['Title' => 'Reports Role']);
        $this->reportsRole->write();
        PermissionRoleCode::create(['RoleID' => $this->reportsRole->ID, 'Code' => 'CMS_ACCESS_ReportAdmin'])->write();
        $this->childGroup = $this->createGroup(
            'Child Group',
            ['CMS_ACCESS_CMSMain', 'CMS_ACCESS_AssetAdmin'],
            $this->parentGroup
        );
        $this->childGroup->Roles()->add($this->reportsRole);
    }

    private function sourceItem(array $answer, string $name, string $code): array
    {
        foreach ($this->stateEntry($answer, $name)['source'] as $item) {
            if ($item['value'] === $code) {
                return $item;
            }
        }
        $this->fail("The source of $name has no item for $code");
    }

    public function testPermissionsHoldsOnlyTheCodesAssignedDirectly(): void
    {
        $this->createInheritanceGroups();
        $this->logInAsRole('administrator');
        $response = $this->sendToResource('GET', "groups/{$this->childGroup->ID}");
        $this->assertStatus(200, $response);
        $this->assertSame(['CMS_ACCESS_CMSMain'], $this->decode($response)['Permissions']);
    }

    public function testSchemaNamesPermissionsAsACheckboxSetWithAnInheritedSource(): void
    {
        $this->createInheritanceGroups();
        $this->logInAsRole('administrator');
        $response = $this->sendToResource('GET', "groups/{$this->childGroup->ID}/schema", null, 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $field = $this->schemaField($answer, 'Permissions');
        $this->assertSame('CheckboxSetField', $field['component']);
        $this->assertSame('MultiSelect', $field['schemaType']);
        $entry = $this->stateEntry($answer, 'Permissions');
        $this->assertSame(['CMS_ACCESS_CMSMain'], $entry['value']);
        foreach ($entry['source'] as $item) {
            $this->assertEqualsCanonicalizing(['value', 'title', 'disabled', 'inherited'], array_keys($item));
        }
        $asset = $this->sourceItem($answer, 'Permissions', 'CMS_ACCESS_AssetAdmin');
        $this->assertTrue($asset['disabled']);
        $this->assertSame(['inherited from group "Parent Group"'], $asset['inherited']);
        $report = $this->sourceItem($answer, 'Permissions', 'CMS_ACCESS_ReportAdmin');
        $this->assertTrue($report['disabled']);
        $this->assertSame(['inherited from role "Reports Role"'], $report['inherited']);
        $main = $this->sourceItem($answer, 'Permissions', 'CMS_ACCESS_CMSMain');
        $this->assertFalse($main['disabled']);
        $this->assertSame([], $main['inherited']);
        $admin = $this->sourceItem($answer, 'Permissions', 'ADMIN');
        $this->assertSame('Administrator: Full administrative rights', $admin['title']);
        $this->assertFalse($admin['disabled']);
        $this->assertSame([], $admin['inherited']);
        $edit = $this->sourceItem($answer, 'Permissions', 'EDIT_PERMISSIONS');
        $this->assertSame('Roles and access permissions: Manage permissions for groups', $edit['title']);
        $this->assertFalse($edit['disabled']);
        $this->assertSame([], $edit['inherited']);
    }

    public function testPrivilegedCodeIsDisabledForAUserWithoutAdmin(): void
    {
        $this->logInAsRole('manager');
        $response = $this->sendToResource('GET', "groups/{$this->plainGroup->ID}/schema", null, 'form-schema');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        foreach (['ADMIN', 'APPLY_ROLES', 'EDIT_PERMISSIONS'] as $code) {
            $item = $this->sourceItem($answer, 'Permissions', $code);
            $this->assertTrue($item['disabled']);
            $this->assertSame([], $item['inherited']);
        }
        $this->assertFalse($this->sourceItem($answer, 'Permissions', 'CMS_ACCESS_CMSMain')['disabled']);
        $this->assertSame(['CMS_ACCESS_CMSMain'], $this->stateEntry($answer, 'Permissions')['value']);
    }

    public static function providePermissionsReplacesTheCodesTheGroupHoldsDirectly(): array
    {
        return [
            'replace' => ['codes' => ['CMS_ACCESS_ReportAdmin', 'ADMIN'], 'expected' => ['ADMIN', 'CMS_ACCESS_ReportAdmin']],
            'empty list' => ['codes' => [], 'expected' => []],
        ];
    }

    #[DataProvider('providePermissionsReplacesTheCodesTheGroupHoldsDirectly')]
    public function testPermissionsReplacesTheCodesTheGroupHoldsDirectly(array $codes, array $expected): void
    {
        $this->logInAsRole('administrator');
        $this->activateSudoMode();
        $response = $this->sendToResource('PATCH', "groups/{$this->plainGroup->ID}", ['Permissions' => $codes]);
        $this->assertStatus(200, $response);
        $returned = $this->decode($response)['Permissions'];
        sort($returned);
        $this->assertSame($expected, $returned);
        $this->assertSame($expected, $this->storedPermissionCodes($this->plainGroup));
    }

    public static function provideCodeTheSourceDoesNotOfferAsEnabledIsRefusedBeforeAnyWrite(): array
    {
        return [
            'privileged code for a non-admin' => [
                'actor' => 'manager',
                'group' => 'plain',
                'codes' => ['CMS_ACCESS_CMSMain', 'ADMIN'],
            ],
            'another privileged code' => ['actor' => 'manager', 'group' => 'plain', 'codes' => ['APPLY_ROLES']],
            'inherited code' => [
                'actor' => 'administrator',
                'group' => 'child',
                'codes' => ['CMS_ACCESS_CMSMain', 'CMS_ACCESS_AssetAdmin'],
            ],
            'unknown code' => ['actor' => 'administrator', 'group' => 'plain', 'codes' => ['NO_SUCH_CODE']],
        ];
    }

    #[DataProvider('provideCodeTheSourceDoesNotOfferAsEnabledIsRefusedBeforeAnyWrite')]
    public function testCodeTheSourceDoesNotOfferAsEnabledIsRefusedBeforeAnyWrite(
        string $actor,
        string $group,
        array $codes
    ): void {
        $this->createInheritanceGroups();
        $this->logInAsRole($actor);
        $this->activateSudoMode();
        $target = $group === 'plain' ? $this->plainGroup : $this->childGroup;
        $expected = $group === 'plain' ? ['CMS_ACCESS_CMSMain'] : ['CMS_ACCESS_AssetAdmin', 'CMS_ACCESS_CMSMain'];
        $response = $this->sendToResource('PATCH', "groups/$target->ID", ['Title' => 'Changed', 'Permissions' => $codes]);
        $this->assertSingleError(422, 'value_not_allowed', $response, 'Permissions');
        $this->assertSame($target->Title, Group::get()->byID($target->ID)->Title);
        $this->assertSame($expected, $this->storedPermissionCodes($target));
    }

    public function testGroupThatFailsItsOwnValidationKeepsItsPermissions(): void
    {
        $appliers = $this->createGroup('Appliers', ['APPLY_ROLES']);
        $this->logInAsRole('manager');
        $this->activateSudoMode();
        $response = $this->sendToResource('PATCH', "groups/{$this->plainGroup->ID}", [
            'ParentID' => $appliers->ID,
            'Permissions' => ['CMS_ACCESS_ReportAdmin'],
        ]);
        $this->assertStatus(422, $response);
        $this->assertSame('validation_failed', $this->decode($response)['errors'][0]['code']);
        $stored = Group::get()->byID($this->plainGroup->ID);
        $this->assertSame(0, (int) $stored->ParentID);
        $this->assertSame(['CMS_ACCESS_CMSMain'], $this->storedPermissionCodes($this->plainGroup));
    }

    private function storedRoleCodes(PermissionRole $role): array
    {
        $codes = PermissionRoleCode::get()->filter('RoleID', $role->ID)->column('Code');
        sort($codes);
        return $codes;
    }

    public function testRoleCodesIsAListOfCodesReadWrittenAndCheckedLikePermissions(): void
    {
        $this->logInAsRole('administrator');
        $this->activateSudoMode();
        $url = "permission-roles/{$this->writersRole->ID}";
        $read = $this->sendToResource('GET', $url);
        $this->assertStatus(200, $read);
        $this->assertSame(['CMS_ACCESS_CMSMain'], $this->decode($read)['Codes']);
        $schema = $this->sendToResource('GET', "$url/schema", null, 'form-schema');
        $this->assertStatus(200, $schema);
        $main = $this->sourceItem($this->decode($schema), 'Codes', 'CMS_ACCESS_CMSMain');
        $this->assertFalse($main['disabled']);
        $this->assertSame([], $main['inherited']);
        $patch = $this->sendToResource('PATCH', $url, ['Codes' => ['CMS_ACCESS_ReportAdmin']]);
        $this->assertStatus(200, $patch);
        $this->assertSame(['CMS_ACCESS_ReportAdmin'], $this->decode($patch)['Codes']);
        $this->assertSame(['CMS_ACCESS_ReportAdmin'], $this->storedRoleCodes($this->writersRole));
        $refused = $this->sendToResource('PATCH', $url, ['Codes' => ['NO_SUCH_CODE']]);
        $this->assertSingleError(422, 'value_not_allowed', $refused, 'Codes');
        $this->assertSame(['CMS_ACCESS_ReportAdmin'], $this->storedRoleCodes($this->writersRole));
        $created = $this->sendToResource('POST', 'permission-roles', [
            'Title' => 'Auditors',
            'Codes' => ['CMS_ACCESS_ReportAdmin'],
        ]);
        $this->assertStatus(201, $created);
        $auditors = PermissionRole::get()->byID($this->decode($created)['ID']);
        $this->assertSame(['CMS_ACCESS_ReportAdmin'], $this->storedRoleCodes($auditors));
    }
}
