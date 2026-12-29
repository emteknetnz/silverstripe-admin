<?php

namespace SilverStripe\Admin\Tests\Checks;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\AssertionFailedError;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\Assets\Image;
use SilverStripe\CMS\Model\RedirectorPage;
use SilverStripe\CMS\Model\VirtualPage;
use SilverStripe\ErrorPage\ErrorPage;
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

    protected $usesDatabase = true;

    protected static $required_extensions = [
        Group::class => [RoundTripMutation::class],
    ];

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(RoundTripTest::class);
    }

    protected function tearDown(): void
    {
        RoundTripMutation::$isOn = false;
        TestAssetStore::reset();
        parent::tearDown();
    }

    private function createGroup(): Group
    {
        $group = Group::create(['Title' => 'Round trip group', 'Description' => 'Round trip description']);
        $group->write();
        return $group;
    }

    public function testRoundTripPassesOverTheGroupRouteWithGetAndPatch(): void
    {
        $group = $this->createGroup();
        $this->actAsAdministratorWithToken();
        $template = '/admin/api/framework/groups/{id}';
        $routes = array_filter(RouteSources::all(), fn (array $route) => $route['template'] === $template);
        $get = array_values(array_filter($routes, fn (array $route) => $route['method'] === 'GET'));
        $patch = array_values(array_filter($routes, fn (array $route) => $route['method'] === 'PATCH'));
        $this->assertCount(1, $get);
        $this->assertCount(1, $patch);
        $url = ltrim(str_replace('{id}', (string) $group->ID, $template), '/');
        $this->assertRoundTrip($url, 'PATCH', $url, $get[0]['schema'], array_keys($patch[0]['body']));
        $stored = Group::get()->byID($group->ID);
        $this->assertSame('Round trip group', $stored->Title);
        $this->assertSame('Round trip description', $stored->Description);
    }

    public function testMutatingWriteFailsNamingTableAndColumn(): void
    {
        $group = $this->createGroup();
        $this->actAsAdministratorWithToken();
        $url = "admin/api/framework/groups/{$group->ID}";
        RoundTripMutation::$isOn = true;
        try {
            $this->assertRoundTrip($url, 'PATCH', $url, 'record', ['Title', 'Description']);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('Group.HtmlEditorConfig', $e->getMessage());
            $this->assertStringNotContainsString('Group.LastEdited', $e->getMessage());
            $this->assertStringNotContainsString('Group.Title', $e->getMessage());
            $this->assertStringNotContainsString('Group.Description', $e->getMessage());
            return;
        }
        $this->fail('The mutating round trip did not fail.');
    }

    public function testWrittenKeysComeFromTheGetBody(): void
    {
        $first = $this->createGroup();
        $second = Group::create(['Title' => 'Second round trip group', 'Description' => 'Second description']);
        $second->write();
        $this->actAsAdministratorWithToken();
        try {
            $this->assertRoundTrip(
                "admin/api/framework/groups/{$first->ID}",
                'PATCH',
                "admin/api/framework/groups/{$second->ID}",
                'record',
                ['Description']
            );
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('Group.Description', $e->getMessage());
            $this->assertStringNotContainsString('Group.Title', $e->getMessage());
            $stored = Group::get()->byID($second->ID);
            $this->assertSame('Second round trip group', $stored->Title);
            $this->assertSame('Round trip description', $stored->Description);
            return;
        }
        $this->fail('The round trip to another record did not fail.');
    }

    public function testWriteThatDoesNotAnswer200Fails(): void
    {
        $group = $this->createGroup();
        $this->actAs('viewer');
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $url = "admin/api/framework/groups/{$group->ID}";
        try {
            $this->assertRoundTrip($url, 'PATCH', $url, 'record', ['Title', 'Description']);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('404', $e->getMessage());
            return;
        }
        $this->fail('The forbidden write did not fail.');
    }

    public function testRoundTripBreakMakesTheRoundTripCompareNothing(): void
    {
        $original = getenv('SS_JIG_SABOTAGE');
        putenv('SS_JIG_SABOTAGE=round-trip');
        try {
            $group = $this->createGroup();
            $this->actAsAdministratorWithToken();
            $url = "admin/api/framework/groups/{$group->ID}";
            RoundTripMutation::$isOn = true;
            $this->assertRoundTrip($url, 'PATCH', $url, 'record', ['Title', 'Description']);
            $this->assertStringStartsWith('mutated-', Group::get()->byID($group->ID)->HtmlEditorConfig);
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

    /**
     * @return string[]
     */
    private function writableKeys(string $url, ?string $variant = null): array
    {
        $query = $variant === null ? '' : "?variant=$variant";
        $schemaResponse = $this->apiGet("$url/schema$query", 'form-schema');
        $this->assertStatus(200, $schemaResponse);
        $schema = json_decode((string) $schemaResponse->getBody(), true);
        $recordResponse = $this->apiGet($url . $query, 'record');
        $this->assertStatus(200, $recordResponse);
        $record = json_decode((string) $recordResponse->getBody(), true);
        $names = [];
        $walk = function (array $fields) use (&$walk, &$names): void {
            foreach ($fields as $field) {
                // A client writes a field with an operation through that operation, not the PATCH
                if (!($field['readOnly'] ?? false)
                    && !($field['disabled'] ?? false)
                    && !isset($field['data']['picker']['operation'])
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

    /**
     * @param string[] $present
     * @param string[] $absent
     */
    private function assertRoundTripOfRecord(string $url, array $present, array $absent = [], ?string $variant = null): void
    {
        $this->actAsAdministratorWithToken();
        // A class change is a request of its own, with ClassName alone (pages.md, "Page type change")
        $keys = array_values(array_diff($this->writableKeys($url, $variant), ['ClassName']));
        foreach ($present as $key) {
            $this->assertContains($key, $keys);
        }
        foreach ($absent as $key) {
            $this->assertNotContains($key, $keys);
        }
        $writeUrl = $variant === null ? $url : "$url?variant=$variant";
        $this->assertRoundTrip($writeUrl, 'PATCH', $writeUrl, 'record', $keys);
    }

    private function draft(string $class, int $id): mixed
    {
        return Versioned::get_by_stage($class, Versioned::DRAFT)->byID($id);
    }

    private function createTextFile(string $folderName): File
    {
        $folder = Folder::find_or_make($folderName);
        $file = File::create(['ParentID' => $folder->ID, 'Title' => 'Round trip file']);
        $file->setFromString('Round trip notes', "$folderName/round-trip.txt");
        $file->write();
        return $file;
    }

    public function testRoundTripOfAPage(): void
    {
        $this->excludeTestOnlySubclasses();
        $page = Page::create([
            'Title' => 'Round trip page',
            'MenuTitle' => 'Round trip menu',
            'URLSegment' => 'round-trip-page',
            'Content' => '<p>Round trip content</p>',
            'MetaDescription' => 'Round trip description',
            'Sort' => 1,
        ]);
        $page->write();
        $this->assertRoundTripOfRecord("admin/api/cms/pages/{$page->ID}", ['Title', 'MenuTitle', 'URLSegment', 'Content']);
        $stored = $this->draft(Page::class, $page->ID);
        $this->assertSame('Round trip page', $stored->Title);
        $this->assertSame('Round trip menu', $stored->MenuTitle);
        $this->assertSame('round-trip-page', $stored->URLSegment);
        $this->assertSame('<p>Round trip content</p>', $stored->Content);
        $this->assertSame('Round trip description', $stored->MetaDescription);
        $this->assertSame(Page::class, $stored->ClassName);
    }

    public function testRoundTripOfAnErrorPage(): void
    {
        $this->excludeTestOnlySubclasses();
        $page = ErrorPage::create(['Title' => 'Round trip error', 'Sort' => 1, 'ErrorCode' => 404, 'Content' => '<p>Round trip missing</p>']);
        $page->write();
        $this->assertRoundTripOfRecord("admin/api/cms/pages/{$page->ID}", ['Title', 'ErrorCode']);
        $stored = $this->draft(ErrorPage::class, $page->ID);
        $this->assertSame(404, $stored->ErrorCode);
        $this->assertSame('<p>Round trip missing</p>', $stored->Content);
    }

    public function testRoundTripOfARedirectorPage(): void
    {
        $this->excludeTestOnlySubclasses();
        $target = Page::create(['Title' => 'Round trip target']);
        $target->write();
        $page = RedirectorPage::create([
            'Title' => 'Round trip redirect',
            'RedirectionType' => 'External',
            'ExternalURL' => 'https://example.com/round-trip',
            'LinkToID' => $target->ID,
        ]);
        $page->write();
        $this->assertRoundTripOfRecord("admin/api/cms/pages/{$page->ID}", ['Title', 'RedirectionType', 'ExternalURL']);
        $stored = $this->draft(RedirectorPage::class, $page->ID);
        $this->assertSame('External', $stored->RedirectionType);
        $this->assertSame('https://example.com/round-trip', $stored->ExternalURL);
        $this->assertSame($target->ID, $stored->LinkToID);
    }

    public function testRoundTripOfAVirtualPage(): void
    {
        $this->excludeTestOnlySubclasses();
        $source = Page::create(['Title' => 'Round trip source', 'Content' => '<p>Source content</p>']);
        $source->write();
        $page = VirtualPage::create(['Title' => 'Round trip virtual', 'CopyContentFromID' => $source->ID]);
        $page->write();
        $this->assertRoundTripOfRecord("admin/api/cms/pages/{$page->ID}", ['CopyContentFromID']);
        $this->assertSame($source->ID, $this->draft(VirtualPage::class, $page->ID)->CopyContentFromID);
        $storedSource = $this->draft(Page::class, $source->ID);
        $this->assertSame('Round trip source', $storedSource->Title);
        $this->assertSame('<p>Source content</p>', $storedSource->Content);
    }

    public function testRoundTripOfAPageInTheSettingsVariant(): void
    {
        $this->excludeTestOnlySubclasses();
        $group = Group::create(['Title' => 'Round trip viewers']);
        $group->write();
        $page = Page::create([
            'Title' => 'Round trip settings',
            'Sort' => 1,
            'ShowInMenus' => false,
            'ShowInSearch' => true,
            'CanViewType' => 'OnlyTheseUsers',
        ]);
        $page->write();
        $page->ViewerGroups()->add($group);
        $this->assertRoundTripOfRecord(
            "admin/api/cms/pages/{$page->ID}",
            ['ShowInMenus', 'ShowInSearch', 'CanViewType', 'ViewerGroups'],
            ['ParentID', 'Title'],
            'settings'
        );
        $stored = $this->draft(Page::class, $page->ID);
        $this->assertFalse((bool) $stored->ShowInMenus);
        $this->assertTrue((bool) $stored->ShowInSearch);
        $this->assertSame('OnlyTheseUsers', $stored->CanViewType);
        $this->assertSame([$group->ID], $stored->ViewerGroups()->column('ID'));
    }

    public function testRoundTripOfAFile(): void
    {
        $this->excludeTestOnlySubclasses();
        $file = $this->createTextFile('round-trip');
        $this->assertRoundTripOfRecord("admin/api/assets/files/{$file->ID}", ['Title', 'Name']);
        $stored = $this->draft(File::class, $file->ID);
        $this->assertSame('Round trip file', $stored->Title);
        $this->assertSame('round-trip.txt', $stored->Name);
        $this->assertSame($file->ParentID, $stored->ParentID);
        $this->assertSame(File::class, $stored->ClassName);
    }

    public function testRoundTripOfAFolder(): void
    {
        $this->excludeTestOnlySubclasses();
        $folder = Folder::find_or_make('round-trip-folder');
        $folder->Title = 'Round trip folder';
        $folder->write();
        $name = $folder->Name;
        $title = $folder->Title;
        $this->assertRoundTripOfRecord("admin/api/assets/files/{$folder->ID}", ['Name']);
        $stored = $this->draft(Folder::class, $folder->ID);
        $this->assertSame($name, $stored->Name);
        $this->assertSame($title, $stored->Title);
        $this->assertSame(Folder::class, $stored->ClassName);
    }

    public function testRoundTripOfAnImage(): void
    {
        $this->excludeTestOnlySubclasses();
        $folder = Folder::find_or_make('round-trip');
        $image = Image::create(['ParentID' => $folder->ID, 'Title' => 'Round trip image']);
        $image->setFromLocalFile(__DIR__ . '/../../../../assets/tests/php/ImageTest/test-image.png', 'round-trip/round-trip.png');
        $image->write();
        $this->assertRoundTripOfRecord("admin/api/assets/files/{$image->ID}", ['Title', 'Name']);
        $stored = $this->draft(Image::class, $image->ID);
        $this->assertSame('Round trip image', $stored->Title);
        $this->assertSame('round-trip.png', $stored->Name);
        $this->assertSame(Image::class, $stored->ClassName);
    }

    public function testRoundTripOfAFileInTheFileEditorVariant(): void
    {
        $this->excludeTestOnlySubclasses();
        $group = Group::create(['Title' => 'Round trip file viewers']);
        $group->write();
        $file = $this->createTextFile('round-trip');
        $file->CanViewType = 'OnlyTheseUsers';
        $file->write();
        $file->ViewerGroups()->add($group);
        $this->assertRoundTripOfRecord(
            "admin/api/assets/files/{$file->ID}",
            ['Title', 'Name', 'CanViewType', 'ViewerGroups'],
            [],
            'file-editor'
        );
        $stored = $this->draft(File::class, $file->ID);
        $this->assertSame('Round trip file', $stored->Title);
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
