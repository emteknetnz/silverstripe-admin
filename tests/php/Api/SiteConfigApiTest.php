<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;
use SilverStripe\SiteConfig\SiteConfig;

class SiteConfigApiTest extends ApiTestCase
{
    private int $siteConfigID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $siteConfig = SiteConfig::current_site_config();
        $siteConfig->Title = 'Breadth Site';
        $siteConfig->Tagline = 'Breadth tagline';
        $siteConfig->write();
        $this->siteConfigID = $siteConfig->ID;
    }

    public function testAdminReadsSingletonWithNoID(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('siteconfig/site-config');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Breadth Site', $body['Title'] ?? null);
        $this->assertSame('Breadth tagline', $body['Tagline'] ?? null);
        $this->assertSame('Anyone', $body['CanViewType'] ?? null);
        $this->assertStringEndsWith('/admin/api/siteconfig/site-config', $body['links']['self'] ?? '');
        $this->assertStringEndsWith('/admin/api/siteconfig/site-config/schema', $body['links']['schema'] ?? '');
        $this->assertTrue($body['meta']['can']['edit'] ?? null);
    }

    public function testAdminReadsSingletonSchemaWithNoID(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('siteconfig/site-config/schema', [], ['X-Formschema-Request' => 'schema,state']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayHasKey('schema', $body);
        $this->assertCount(1, $this->findFields($body['schema']['fields'] ?? [], 'Title'));
        $this->assertCount(1, $this->findFields($body['schema']['fields'] ?? [], 'ViewerGroups'));
        $this->assertStringEndsWith('/admin/api/siteconfig/site-config', $body['schema']['action'] ?? '');
    }

    public function testEditorCannotReadSingleton(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('siteconfig/site-config');
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertStringNotContainsString('Breadth Site', $response->getBody());
    }

    public function testEditorPatchIsRefusedAndChangesNothing(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch('siteconfig/site-config', ['Title' => 'Hacked']);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame('Breadth Site', $this->readRow()['Title']);
    }

    public function testAdminPatchStoresTitle(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch('siteconfig/site-config', ['Title' => 'X']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('X', $body['Title'] ?? null);
        $this->assertSame('X', $this->readRow()['Title']);
        $this->assertSame('Breadth tagline', $this->readRow()['Tagline']);
    }

    public function testSingletonHasNoAddressWithAnID(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("siteconfig/site-config/{$this->siteConfigID}");
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testGroupCandidatesComeFromNoIDContext(): void
    {
        $editorGroupID = $this->editorGroupID();
        $this->actAs('admin');
        $response = $this->apiGet('framework/groups', ['context' => ['record' => 'siteconfig/site-config', 'relation' => 'ViewerGroups']]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        foreach (['items', 'total', 'limit', 'offset'] as $key) {
            $this->assertArrayHasKey($key, $body);
        }
        $this->assertContains(['ID' => $editorGroupID, 'Title' => 'api-editor'], $body['items']);
        foreach ($body['items'] as $item) {
            $keys = array_keys($item);
            sort($keys);
            $this->assertSame(['ID', 'Title'], $keys);
            $this->assertIsInt($item['ID']);
        }
        $this->assertGreaterThanOrEqual(4, $body['total']);
    }

    public function testEditorGetsForbiddenForNoIDContext(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('framework/groups', ['context' => ['record' => 'siteconfig/site-config', 'relation' => 'ViewerGroups']]);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertStringNotContainsString('api-editor', $response->getBody());
    }

    public function testPickerContextWithIDAddedToSingletonIsNotFound(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('framework/groups', ['context' => ['record' => "siteconfig/site-config/{$this->siteConfigID}", 'relation' => 'ViewerGroups']]);
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testNoIDContextForNonSingletonStaysMalformed(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('framework/groups', ['context' => ['record' => 'cms/pages', 'relation' => 'ViewerGroups']]);
        $this->assertApiError($response, 400, 'invalid_context');
    }

    public function testGroupIDOutsideCandidatesIsRefusedOnSave(): void
    {
        $missing = (int) Group::get()->max('ID') + 1000;
        $this->actAs('admin');
        $response = $this->apiPatch('siteconfig/site-config', ['CanViewType' => 'OnlyTheseUsers', 'ViewerGroups' => [$missing]]);
        $this->assertApiError($response, 422, 'value_not_allowed', 'ViewerGroups');
        $this->assertSame('Anyone', $this->readRow()['CanViewType']);
        $this->assertSame([], $this->readViewerGroupIDs());
    }

    public function testGroupIDAmongCandidatesIsSaved(): void
    {
        $groupID = $this->editorGroupID();
        $this->actAs('admin');
        $response = $this->apiPatch('siteconfig/site-config', ['CanViewType' => 'OnlyTheseUsers', 'ViewerGroups' => [$groupID]]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('OnlyTheseUsers', $this->readRow()['CanViewType']);
        $this->assertSame([$groupID], $this->readViewerGroupIDs());
    }

    public function testSettingsMenuSectionNamesSingletonResource(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('admin/menu');
        $this->assertSame(200, $response->getStatusCode());
        $item = $this->menuItems($response)['SilverStripe-SiteConfig-SiteConfigLeftAndMain'] ?? [];
        $this->assertSame('component', $item['type'] ?? null);
        $this->assertSame(['siteconfig/site-config'], array_column($item['resources'] ?? [], 'name'));
    }

    private function editorGroupID(): int
    {
        return (int) Group::get()->filter('Title', 'api-editor')->first()->ID;
    }

    private function readViewerGroupIDs(): array
    {
        $result = DB::prepared_query('SELECT "GroupID" FROM "SiteConfig_ViewerGroups" WHERE "SiteConfigID" = ?', [$this->siteConfigID]);
        $ids = [];
        foreach ($result as $row) {
            $ids[] = (int) $row['GroupID'];
        }
        return $ids;
    }

    private function readRow(): array
    {
        return DB::prepared_query('SELECT * FROM "SiteConfig" WHERE "ID" = ?', [$this->siteConfigID])->record();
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

    private function menuItems(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        $this->assertIsArray($body['items'] ?? null);
        $this->assertTrue(array_is_list($body['items']));
        return array_column($body['items'], null, 'code');
    }
}
