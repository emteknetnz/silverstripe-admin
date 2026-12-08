<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;
use SilverStripe\Security\Permission;

class AccessApiTest extends ApiTestCase
{
    private int $parentID = 0;

    private int $childID = 0;

    private int $grandchildID = 0;

    private int $rootID = 0;

    private int $openID = 0;

    private int $parentGroupID = 0;

    private int $childGroupID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $this->logInWithPermission('ADMIN');
        $parent = Page::create(['Title' => 'Access Parent', 'ParentID' => 0, 'CanViewType' => 'LoggedInUsers', 'CanEditType' => 'Inherit']);
        $parent->write();
        $this->parentID = $parent->ID;
        $child = Page::create(['Title' => 'Access Child', 'ParentID' => $parent->ID, 'CanViewType' => 'Inherit', 'CanEditType' => 'Inherit']);
        $child->write();
        $this->childID = $child->ID;
        $grandchild = Page::create(['Title' => 'Access Grandchild', 'ParentID' => $child->ID, 'CanViewType' => 'Inherit', 'CanEditType' => 'Inherit']);
        $grandchild->write();
        $this->grandchildID = $grandchild->ID;
        $root = Page::create(['Title' => 'Access Root', 'ParentID' => 0, 'CanViewType' => 'Inherit', 'CanEditType' => 'Inherit']);
        $root->write();
        $this->rootID = $root->ID;
        $open = Page::create(['Title' => 'Access Open', 'ParentID' => 0, 'CanViewType' => 'Anyone', 'CanEditType' => 'LoggedInUsers']);
        $open->write();
        $this->openID = $open->ID;
        $parentGroup = Group::create(['Title' => 'Access Parent Group']);
        $parentGroup->write();
        Permission::grant($parentGroup->ID, 'CMS_ACCESS_ReportAdmin');
        $this->parentGroupID = $parentGroup->ID;
        $childGroup = Group::create(['Title' => 'Access Child Group', 'ParentID' => $parentGroup->ID]);
        $childGroup->write();
        Permission::grant($childGroup->ID, 'CMS_ACCESS_AssetAdmin');
        $this->childGroupID = $childGroup->ID;
        $this->logOut();
    }

    public function testChildInheritingViewGetsParentRuleInMetaAccess(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->childID}", ['variant' => 'settings']);
        $body = $this->decode($response);
        $from = $this->linkOf("cms/pages/{$this->parentID}");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Inherit', $body['CanViewType'] ?? null);
        $this->assertSame(['type' => 'LoggedInUsers', 'from' => $from], $body['meta']['access']['view'] ?? null);
    }

    public function testWalkPassesMoreThanOneInheritingParent(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->grandchildID}", ['variant' => 'settings']);
        $body = $this->decode($response);
        $from = $this->linkOf("cms/pages/{$this->parentID}");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['type' => 'LoggedInUsers', 'from' => $from], $body['meta']['access']['view'] ?? null);
    }

    public function testRootPageInheritingBothRulesGetsThemFromSiteConfig(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->rootID}", ['variant' => 'settings']);
        $body = $this->decode($response);
        $from = $this->linkOf('siteconfig/site-config');
        $expected = [
            'view' => ['type' => 'Anyone', 'from' => $from],
            'edit' => ['type' => 'OnlyTheseUsers', 'from' => $from],
        ];
        $this->assertSame(200, $response->getStatusCode());
        $this->assertEquals($expected, $body['meta']['access'] ?? null);
    }

    public function testPageWithOwnRuleNamesItselfAndEditRuleWalksSeparately(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->parentID}", ['variant' => 'settings']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(
            ['type' => 'LoggedInUsers', 'from' => $this->linkOf("cms/pages/{$this->parentID}")],
            $body['meta']['access']['view'] ?? null
        );
        $this->assertSame(
            ['type' => 'OnlyTheseUsers', 'from' => $this->linkOf('siteconfig/site-config')],
            $body['meta']['access']['edit'] ?? null
        );
    }

    public function testListItemsCarryMetaAccess(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('cms/pages', ['filter' => ['ParentID' => $this->parentID]]);
        $body = $this->decode($response);
        $items = array_values(array_filter($body['items'] ?? [], fn (array $item) => ($item['ID'] ?? null) === $this->childID));
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $items);
        $this->assertSame(
            ['type' => 'LoggedInUsers', 'from' => $this->linkOf("cms/pages/{$this->parentID}")],
            $items[0]['meta']['access']['view'] ?? null
        );
    }

    public function testUserWithoutGrantAccessCannotWriteCanViewType(): void
    {
        $this->actAs('viewer');
        $get = $this->decode($this->apiGet("cms/pages/{$this->openID}"));
        $response = $this->apiPatch("cms/pages/{$this->openID}?variant=settings", ['CanViewType' => 'LoggedInUsers']);
        $row = DB::prepared_query('SELECT "CanViewType" FROM "SiteTree" WHERE "ID" = ?', [$this->openID])->value();
        $this->assertTrue($get['meta']['can']['edit'] ?? null);
        $this->assertApiError($response, 422, 'field_not_writable', 'CanViewType');
        $this->assertSame('Anyone', $row);
    }

    public function testEditorSetsOnlyTheseUsersWithViewerGroupAndReadsItBack(): void
    {
        $this->actAs('editor');
        $groupID = Group::get()->filter('Title', 'api-editor')->first()->ID;
        $patch = $this->apiPatch("cms/pages/{$this->childID}?variant=settings", ['CanViewType' => 'OnlyTheseUsers', 'ViewerGroups' => [$groupID]]);
        $response = $this->apiGet("cms/pages/{$this->childID}", ['variant' => 'settings']);
        $body = $this->decode($response);
        $this->assertSame(200, $patch->getStatusCode());
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('OnlyTheseUsers', $body['CanViewType'] ?? null);
        $this->assertSame([$groupID], $body['ViewerGroups'] ?? null);
    }

    public function testGroupSchemaShowsInheritedCodeDisabledWithReason(): void
    {
        $this->serveGroups();
        $this->actAs('admin');
        $response = $this->apiGet("framework/groups/{$this->childGroupID}/schema");
        $body = $this->decode($response);
        $fields = array_values(array_filter(
            $this->findFields($body['schema']['fields'] ?? [], 'Permissions'),
            fn (array $field) => ($field['component'] ?? null) === 'CheckboxSetField'
        ));
        $state = $this->findPermissionState($body);
        $items = [];
        foreach ($state['source'] ?? [] as $item) {
            $items[$item['value']] = $item;
            $keys = array_keys($item);
            sort($keys);
            $this->assertSame(['disabled', 'inherited', 'title', 'value'], $keys);
        }
        $value = $state['value'] ?? [];
        sort($value);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $fields);
        $this->assertSame('CheckboxSetField', $fields[0]['component'] ?? null);
        $this->assertSame(['CMS_ACCESS_AssetAdmin'], $value);
        $this->assertTrue($items['CMS_ACCESS_ReportAdmin']['disabled'] ?? null);
        $this->assertCount(1, $items['CMS_ACCESS_ReportAdmin']['inherited'] ?? []);
        $this->assertStringContainsString('Access Parent Group', $items['CMS_ACCESS_ReportAdmin']['inherited'][0] ?? '');
        $this->assertFalse($items['CMS_ACCESS_AssetAdmin']['disabled'] ?? null);
        $this->assertSame([], $items['CMS_ACCESS_AssetAdmin']['inherited'] ?? null);
        $this->assertSame('Administrator: Full administrative rights', $items['ADMIN']['title'] ?? null);
        $this->assertFalse($items['ADMIN']['disabled'] ?? null);
    }

    public function testGroupRecordReadsDirectCodesOnly(): void
    {
        $this->serveGroups();
        $this->actAs('admin');
        $response = $this->apiGet("framework/groups/{$this->childGroupID}");
        $body = $this->decode($response);
        $codes = $body['Permissions'] ?? [];
        sort($codes);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['CMS_ACCESS_AssetAdmin'], $codes);
    }

    public function testPatchWithListOfCodesReplacesDirectCodes(): void
    {
        $this->serveGroups();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPatch("framework/groups/{$this->childGroupID}", ['Permissions' => ['CMS_ACCESS_CMSMain']]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['CMS_ACCESS_CMSMain'], $body['Permissions'] ?? null);
        $this->assertSame(['CMS_ACCESS_CMSMain'], $this->readGroupCodes($this->childGroupID));
        $this->assertSame(['CMS_ACCESS_ReportAdmin'], $this->readGroupCodes($this->parentGroupID));
    }

    public function testInheritedCodeIsRefusedAndNothingChanges(): void
    {
        $this->serveGroups();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPatch("framework/groups/{$this->childGroupID}", ['Permissions' => ['CMS_ACCESS_AssetAdmin', 'CMS_ACCESS_ReportAdmin']]);
        $this->assertApiError($response, 422, 'value_not_allowed', 'Permissions');
        $this->assertSame(['CMS_ACCESS_AssetAdmin'], $this->readGroupCodes($this->childGroupID));
    }

    public function testNonAdminCannotGrantAdmin(): void
    {
        $this->serveGroups();
        $this->logInWithPermission(['CMS_ACCESS_SecurityAdmin', 'EDIT_PERMISSIONS']);
        $this->activateSudoMode();
        $response = $this->apiPatch("framework/groups/{$this->childGroupID}", ['Permissions' => ['ADMIN']]);
        $this->assertApiError($response, 422, 'value_not_allowed', 'Permissions');
        $this->assertSame(['CMS_ACCESS_AssetAdmin'], $this->readGroupCodes($this->childGroupID));
    }

    public function testEmptyListRemovesEveryDirectCode(): void
    {
        $this->serveGroups();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPatch("framework/groups/{$this->childGroupID}", ['Permissions' => []]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $this->readGroupCodes($this->childGroupID));
        $this->assertSame([], $body['Permissions'] ?? null);
    }

    public function testUnknownCodeIsRefused(): void
    {
        $this->serveGroups();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPatch("framework/groups/{$this->childGroupID}", ['Permissions' => ['NOT_A_REAL_CODE']]);
        $this->assertApiError($response, 422, 'value_not_allowed', 'Permissions');
        $this->assertSame(['CMS_ACCESS_AssetAdmin'], $this->readGroupCodes($this->childGroupID));
    }

    public function testFailedGroupValidationLeavesOldPermissionRows(): void
    {
        $this->serveGroups();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPatch("framework/groups/{$this->childGroupID}", ['Permissions' => ['CMS_ACCESS_CMSMain'], 'Title' => '']);
        $title = DB::prepared_query('SELECT "Title" FROM "Group" WHERE "ID" = ?', [$this->childGroupID])->value();
        $this->assertApiError($response, 422, 'validation_failed', 'Title');
        $this->assertSame(['CMS_ACCESS_AssetAdmin'], $this->readGroupCodes($this->childGroupID));
        $this->assertSame('Access Child Group', $title);
    }

    public function testUserWithoutEditPermissionsHasNoPermissionsField(): void
    {
        $this->serveGroups();
        $this->logInWithPermission('CMS_ACCESS_SecurityAdmin');
        $this->activateSudoMode();
        $schema = $this->apiGet("framework/groups/{$this->childGroupID}/schema");
        $body = $this->decode($schema);
        $response = $this->apiPatch("framework/groups/{$this->childGroupID}", ['Permissions' => ['CMS_ACCESS_CMSMain']]);
        $this->assertSame(200, $schema->getStatusCode());
        $this->assertCount(0, $this->findFields($body['schema']['fields'] ?? [], 'Permissions'));
        $this->assertApiError($response, 422, 'field_not_writable', 'Permissions');
        $this->assertSame(['CMS_ACCESS_AssetAdmin'], $this->readGroupCodes($this->childGroupID));
    }

    private function linkOf(string $path): string
    {
        $this->actAs('admin');
        $body = $this->decode($this->apiGet($path));
        return $body['links']['self'] ?? '';
    }

    private function readGroupCodes(int $groupID): array
    {
        $codes = Permission::get()->filter('GroupID', $groupID)->column('Code');
        sort($codes);
        return $codes;
    }

    private function serveGroups(): void
    {
        $list = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($list as $i => $entry) {
            if (($entry['class'] ?? null) === Group::class) {
                $list[$i] = ['class' => Group::class, 'module' => 'framework', 'name' => 'groups', 'permission' => 'CMS_ACCESS_SecurityAdmin'];
            }
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $list);
    }

    private function findPermissionState(array $body): array
    {
        foreach ($this->findFields($body['state']['fields'] ?? [], 'Permissions') as $entry) {
            if (($entry['id'] ?? null) === 'Permissions') {
                return $entry;
            }
        }
        return [];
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
