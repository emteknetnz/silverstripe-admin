<?php

namespace SilverStripe\Admin\Tests\Checks;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\AssertionFailedError;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;
use SilverStripe\Security\PermissionRole;
use SilverStripe\Security\PermissionRoleCode;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;
use SilverStripe\SiteConfig\SiteConfig;
use SilverStripe\Versioned\Versioned;

class RoundTripTest extends ApiTestCase
{
    use RoundTripAssertions;

    protected static $fixture_file = 'JigCheckControllerTest.yml';

    protected static $extra_dataobjects = [JigCheckRecord::class];

    protected function setUp(): void
    {
        parent::setUp();
        Director::config()->set('rules', [
            'jig-check' => JigCheckController::class,
        ] + Director::config()->get('rules'));
    }

    private function firstID(): int
    {
        return $this->idFromFixture(JigCheckRecord::class, 'first');
    }

    private function draftRecord(int $id): JigCheckRecord
    {
        return Versioned::get_by_stage(JigCheckRecord::class, Versioned::DRAFT)->byID($id);
    }

    public function testRoundTripPassesOverEveryRouteWithGetAndPatch(): void
    {
        $this->actAs('editor');
        $id = $this->firstID();
        $getRoutes = [];
        $patchRoutes = [];
        foreach (RouteSources::all() as $route) {
            if (!str_starts_with($route['template'], '/jig-check/')) {
                continue;
            }
            if ($route['method'] === 'GET') {
                $getRoutes[$route['template']] = $route;
            } elseif ($route['method'] === 'PATCH') {
                $patchRoutes[$route['template']] = $route;
            }
        }
        $templates = array_keys(array_intersect_key($getRoutes, $patchRoutes));
        $this->assertNotEmpty($templates);
        $this->assertContains('/jig-check/records/{id}', $templates);
        foreach ($templates as $template) {
            $url = ltrim(str_replace('{id}', (string) $id, $template), '/');
            $this->assertRoundTrip(
                $url,
                'PATCH',
                $url,
                $getRoutes[$template]['schema'],
                array_keys($patchRoutes[$template]['body'])
            );
        }
        $record = $this->draftRecord($id);
        $this->assertSame('First record', $record->Title);
        $this->assertSame('First content', $record->Content);
        $this->assertSame('code-one', $record->Code);
    }

    public function testMutatingWriteFailsNamingTableAndColumn(): void
    {
        $this->actAs('editor');
        $id = $this->firstID();
        try {
            $this->assertRoundTrip("jig-check/records/$id", 'PATCH', "jig-check/records/$id?mutate=1", 'test:jig-check-record', ['title', 'content']);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('JigCheckRecord.Code', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord.LastEdited', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord.Version', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord_Versions', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord.Title', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord.Content', $e->getMessage());
            return;
        }
        $this->fail('The mutating round trip did not fail.');
    }

    public function testWrittenKeysComeFromTheGetBody(): void
    {
        $this->actAs('editor');
        $first = $this->firstID();
        $second = $this->idFromFixture(JigCheckRecord::class, 'second');
        try {
            $this->assertRoundTrip("jig-check/records/$first", 'PATCH', "jig-check/records/$second", 'test:jig-check-record', ['title']);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('JigCheckRecord.Title', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord.Content', $e->getMessage());
            $record = $this->draftRecord($second);
            $this->assertSame('First record', $record->Title);
            $this->assertSame('Second content', $record->Content);
            return;
        }
        $this->fail('The round trip to another record did not fail.');
    }

    public function testWriteThatDoesNotAnswer200Fails(): void
    {
        $this->actAs('viewer');
        $id = $this->firstID();
        try {
            $this->assertRoundTrip("jig-check/records/$id", 'PATCH', "jig-check/records/$id", 'test:jig-check-record', ['title', 'content']);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('403', $e->getMessage());
            return;
        }
        $this->fail('The forbidden write did not fail.');
    }

    public function testRoundTripBreakMakesTheRoundTripCompareNothing(): void
    {
        $original = getenv('SS_JIG_SABOTAGE');
        putenv('SS_JIG_SABOTAGE=round-trip');
        try {
            $this->actAs('editor');
            $id = $this->firstID();
            $this->assertRoundTrip("jig-check/records/$id", 'PATCH', "jig-check/records/$id?mutate=1", 'test:jig-check-record', ['title', 'content']);
            $this->assertStringStartsWith('mutated-', $this->draftRecord($id)->Code);
        } finally {
            putenv($original === false ? 'SS_JIG_SABOTAGE' : 'SS_JIG_SABOTAGE=' . $original);
        }
    }

    private function actAsAdministratorWithToken(): void
    {
        $this->actAs('administrator');
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
    }

    private function expectMemberFormWarnings(): void
    {
        $this->expectProbeLog('warning', '/"Permissions" is a SilverStripe\\\\Security\\\\PermissionCheckboxSetField_Readonly/');
        $this->expectProbeLog('warning', '/"LoginSessions" is a SilverStripe\\\\SessionManager\\\\FormFields\\\\SessionManagerField/');
    }

    /**
     * @return string[]
     */
    private function writableKeys(string $url): array
    {
        $schemaResponse = $this->apiGet("$url/schema", 'form-schema');
        $this->assertStatus(200, $schemaResponse);
        $schema = json_decode((string) $schemaResponse->getBody(), true);
        $recordResponse = $this->apiGet($url, 'record');
        $this->assertStatus(200, $recordResponse);
        $record = json_decode((string) $recordResponse->getBody(), true);
        $names = [];
        $walk = function (array $fields) use (&$walk, &$names): void {
            foreach ($fields as $field) {
                if (!($field['readOnly'] ?? false)
                    && !($field['disabled'] ?? false)
                    && !in_array($field['schemaType'] ?? null, ['Structural', 'StructuralCustom'], true)
                    && isset($field['name'])
                ) {
                    $names[] = $field['name'];
                }
                $walk($field['children'] ?? []);
            }
        };
        $walk($schema['schema']['fields'] ?? []);
        return array_values(array_diff(array_intersect($names, array_keys($record)), ['ID', 'meta', 'links']));
    }

    public function testRoundTripOfAMemberWritesItsWritableKeysBackAndChangesNothing(): void
    {
        $this->expectMemberFormWarnings();
        $group = Group::create(['Title' => 'Round trip group']);
        $group->write();
        $member = Member::create(['FirstName' => 'Round', 'Surname' => 'Trip', 'Email' => 'round-trip@example.com']);
        $member->write();
        $member->DirectGroups()->add($group);
        $this->actAsAdministratorWithToken();
        $url = "admin/api/framework/members/{$member->ID}";
        $keys = $this->writableKeys($url);
        foreach (['FirstName', 'Surname', 'Email', 'Groups'] as $key) {
            $this->assertContains($key, $keys);
        }
        $this->assertNotContains('Password', $keys);
        $this->assertRoundTrip($url, 'PATCH', $url, 'record', $keys);
        $stored = Member::get()->byID($member->ID);
        $this->assertSame('Round', $stored->FirstName);
        $this->assertSame('Trip', $stored->Surname);
        $this->assertSame('round-trip@example.com', $stored->Email);
        $this->assertSame([$group->ID], $stored->DirectGroups()->column('ID'));
    }

    public function testRoundTripOfAGroupKeepsItsPermissionRowsAndRoles(): void
    {
        $role = PermissionRole::create(['Title' => 'Round trip role']);
        $role->write();
        PermissionRoleCode::create(['RoleID' => $role->ID, 'Code' => 'CMS_ACCESS_CMSMain'])->write();
        $group = Group::create(['Title' => 'Round trip group', 'Description' => 'Round trip description']);
        $group->write();
        Permission::grant($group->ID, 'CMS_ACCESS_CMSMain');
        $group->Roles()->add($role);
        $permissionIDs = Permission::get()->filter('GroupID', $group->ID)->column('ID');
        $this->actAsAdministratorWithToken();
        $url = "admin/api/framework/groups/{$group->ID}";
        $keys = $this->writableKeys($url);
        foreach (['Title', 'Description', 'Permissions', 'Roles'] as $key) {
            $this->assertContains($key, $keys);
        }
        $this->assertRoundTrip($url, 'PATCH', $url, 'record', $keys);
        $permissions = Permission::get()->filter('GroupID', $group->ID);
        $this->assertSame($permissionIDs, $permissions->column('ID'));
        $this->assertSame(['CMS_ACCESS_CMSMain'], $permissions->column('Code'));
        $this->assertSame([$role->ID], Group::get()->byID($group->ID)->Roles()->column('ID'));
    }

    public function testRoundTripOfAPermissionRoleKeepsItsCode(): void
    {
        $role = PermissionRole::create(['Title' => 'Round trip role']);
        $role->write();
        $code = PermissionRoleCode::create(['RoleID' => $role->ID, 'Code' => 'CMS_ACCESS_CMSMain']);
        $code->write();
        $this->actAsAdministratorWithToken();
        $url = "admin/api/framework/permission-roles/{$role->ID}";
        $keys = $this->writableKeys($url);
        foreach (['Title', 'Codes'] as $key) {
            $this->assertContains($key, $keys);
        }
        $this->assertRoundTrip($url, 'PATCH', $url, 'record', $keys);
        $codes = PermissionRole::get()->byID($role->ID)->Codes();
        $this->assertSame([$code->ID], $codes->column('ID'));
        $this->assertSame(['CMS_ACCESS_CMSMain'], $codes->column('Code'));
    }

    public function testRoundTripOfTheSiteConfigKeepsItsValues(): void
    {
        $group = Group::create(['Title' => 'Round trip viewers']);
        $group->write();
        $config = SiteConfig::current_site_config();
        $config->Title = 'Round trip site';
        $config->Tagline = 'Round trip tagline';
        $config->CanViewType = 'OnlyTheseUsers';
        $config->ViewerGroups()->add($group);
        $config->write();
        $this->actAsAdministratorWithToken();
        $url = 'admin/api/siteconfig/site-config';
        $keys = $this->writableKeys($url);
        foreach (['Title', 'Tagline', 'CanViewType', 'ViewerGroups'] as $key) {
            $this->assertContains($key, $keys);
        }
        $this->assertRoundTrip($url, 'PATCH', $url, 'record', $keys);
        $stored = SiteConfig::get()->byID($config->ID);
        $this->assertSame('Round trip site', $stored->Title);
        $this->assertSame('Round trip tagline', $stored->Tagline);
        $this->assertSame('OnlyTheseUsers', $stored->CanViewType);
        $this->assertSame([$group->ID], $stored->ViewerGroups()->column('ID'));
    }

    public static function provideRoundTripChangesIgnoresTheRowsOfTheRecursivePublishAndNothingElse(): array
    {
        $before = [
            'ChangeSet' => [1 => ['ID' => 1, 'Name' => 'a']],
            'ChangeSetItem' => [1 => ['ID' => 1, 'ObjectID' => 3]],
            'Member' => [1 => ['ID' => 1, 'FirstName' => 'A']],
            'Member_Versions' => [],
        ];
        $publishAdded = $before;
        $publishAdded['ChangeSet'][2] = ['ID' => 2, 'Name' => 'b'];
        $publishAdded['ChangeSetItem'][2] = ['ID' => 2, 'ObjectID' => 3];
        $versionsAdded = $before;
        $versionsAdded['Member_Versions'][1] = ['ID' => 1, 'RecordID' => 1];
        $otherAdded = $before;
        $otherAdded['Member'][2] = ['ID' => 2, 'FirstName' => 'B'];
        $publishChanged = $before;
        $publishChanged['ChangeSet'][1]['Name'] = 'z';
        $publishRemoved = $before;
        unset($publishRemoved['ChangeSetItem'][1]);
        $columnChanged = $before;
        $columnChanged['Member'][1]['FirstName'] = 'B';
        return [
            'publish rows added' => ['before' => $before, 'after' => $publishAdded, 'expected' => []],
            'versions row added' => ['before' => $before, 'after' => $versionsAdded, 'expected' => []],
            'other row added' => ['before' => $before, 'after' => $otherAdded, 'expected' => ['Member row 2 added']],
            'publish row changed' => ['before' => $before, 'after' => $publishChanged, 'expected' => ['ChangeSet.Name']],
            'publish row removed' => [
                'before' => $before,
                'after' => $publishRemoved,
                'expected' => ['ChangeSetItem row 1 removed'],
            ],
            'column changed' => ['before' => $before, 'after' => $columnChanged, 'expected' => ['Member.FirstName']],
        ];
    }

    #[DataProvider('provideRoundTripChangesIgnoresTheRowsOfTheRecursivePublishAndNothingElse')]
    public function testRoundTripChangesIgnoresTheRowsOfTheRecursivePublishAndNothingElse(
        array $before,
        array $after,
        array $expected
    ): void {
        $this->assertSame($expected, $this->roundTripChanges($before, $after));
    }
}
