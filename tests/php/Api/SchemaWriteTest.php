<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\SchemaContractTest\SchemaKeysRecord;
use SilverStripe\Admin\Tests\Api\SchemaWriteTest\UploadCandidatesExtension;
use SilverStripe\AssetAdmin\Forms\UploadField;
use SilverStripe\Assets\Image;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\LinkField\Models\FileLink;
use SilverStripe\LinkField\Models\Link;
use SilverStripe\Security\Group;
use SilverStripe\SiteConfig\SiteConfig;

class SchemaWriteTest extends ApiTestCase
{
    protected static $extra_dataobjects = [SchemaKeysRecord::class];

    protected static $required_extensions = [
        UploadField::class => [UploadCandidatesExtension::class],
    ];

    private int $fullID = 0;

    private int $emptyID = 0;

    private int $imageID = 0;

    private int $groupID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->merge(ResourceRegistry::class, 'served_classes', [
            ['class' => SchemaKeysRecord::class, 'module' => 'schema-test', 'name' => 'schema-keys-records'],
        ]);
        $image = Image::create(['Name' => 'schema-write.jpg', 'Title' => 'Schema Write']);
        $image->write();
        $this->imageID = $image->ID;
        $group = Group::create(['Title' => 'schema-write-group']);
        $group->write();
        $this->groupID = $group->ID;
        $full = SchemaKeysRecord::create(['Title' => 'Full', 'ImageID' => $image->ID]);
        $full->write();
        $full->Groups()->add($group);
        $this->fullID = $full->ID;
        $empty = SchemaKeysRecord::create(['Title' => 'Empty']);
        $empty->write();
        $this->emptyID = $empty->ID;
    }

    protected function tearDown(): void
    {
        UploadCandidatesExtension::$isOffering = true;
        parent::tearDown();
    }

    public function testRepresentationHoldsUploadKeyAsIntAndManyManyKeyAsIDList(): void
    {
        $this->actAs('admin');
        $fullResponse = $this->apiGet("schema-test/schema-keys-records/{$this->fullID}");
        $emptyResponse = $this->apiGet("schema-test/schema-keys-records/{$this->emptyID}");
        $full = $this->decode($fullResponse);
        $empty = $this->decode($emptyResponse);
        $this->assertSame(200, $fullResponse->getStatusCode());
        $this->assertSame(200, $emptyResponse->getStatusCode());
        $this->assertSame($this->imageID, $full['ImageID'] ?? null);
        $this->assertSame([$this->groupID], $full['Groups'] ?? null);
        $this->assertSame(0, $empty['ImageID'] ?? null);
        $this->assertSame([], $empty['Groups'] ?? null);
        $this->assertArrayNotHasKey('Image', $full);
        $this->assertArrayNotHasKey('Image', $empty);
    }

    public function testPatchWithImageIDSavesImageAndResponseHoldsIt(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("schema-test/schema-keys-records/{$this->emptyID}", ['ImageID' => $this->imageID]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->imageID, $body['ImageID'] ?? null);
        $this->assertSame($this->imageID, (int) SchemaKeysRecord::get()->byID($this->emptyID)->ImageID);
    }

    public function testUploadFieldWithNoCandidateSourceRefusesIDAndWritesNothing(): void
    {
        UploadCandidatesExtension::$isOffering = false;
        $this->actAs('admin');
        $response = $this->apiPatch("schema-test/schema-keys-records/{$this->emptyID}", ['ImageID' => $this->imageID]);
        $this->assertApiError($response, 422, 'value_not_allowed', 'ImageID');
        $this->assertSame(0, (int) SchemaKeysRecord::get()->byID($this->emptyID)->ImageID);
    }

    public function testRequiredUploadFieldReportsItsApiKey(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("schema-test/schema-keys-records/{$this->fullID}", ['ImageID' => 0]);
        $this->assertApiError($response, 422, 'validation_failed', 'ImageID');
        $this->assertSame($this->imageID, (int) SchemaKeysRecord::get()->byID($this->fullID)->ImageID);
    }

    public function testPatchWithGroupsLinksGroupAndResponseListsIt(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("schema-test/schema-keys-records/{$this->emptyID}", ['Groups' => [$this->groupID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([$this->groupID], $body['Groups'] ?? null);
        $linked = array_map('intval', SchemaKeysRecord::get()->byID($this->emptyID)->Groups()->column('ID'));
        $this->assertSame([$this->groupID], $linked);
    }

    public function testCreatingFileLinkWithNoFileNamesFileID(): void
    {
        $this->actAs('editor');
        $before = Link::get()->count();
        $response = $this->apiPost('linkfield/links', ['ClassName' => FileLink::class, 'LinkText' => 'No file', 'FileID' => 0]);
        $this->assertApiError($response, 422, 'validation_failed', 'FileID');
        $this->assertSame($before, Link::get()->count());
    }

    public function testMappedLeavesOfPageSchemaHoldRepresentationValues(): void
    {
        $pageID = $this->createPage();
        $this->actAs('admin');
        $expectedNames = [
            '' => ['Title', 'URLSegment', 'MenuTitle', 'Content', 'FooterLinkID'],
            'settings' => ['ShowInMenus', 'ShowInSearch', 'CanViewType', 'ViewerGroups'],
        ];
        foreach ($expectedNames as $variant => $names) {
            $query = $variant === '' ? [] : ['variant' => $variant];
            $representation = $this->decode($this->apiGet("cms/pages/$pageID", $query));
            $schemaBody = $this->decode($this->apiGet("cms/pages/$pageID/schema", $query));
            $states = $this->indexStatesByID($schemaBody['state']['fields'] ?? []);
            $compared = [];
            foreach ($this->collectLeaves($schemaBody['schema']['fields'] ?? []) as $leaf) {
                $name = $leaf['name'] ?? '';
                if (in_array($name, ['ID', 'meta', 'links'], true) || !array_key_exists($name, $representation)) {
                    continue;
                }
                $this->assertArrayHasKey($leaf['id'], $states);
                $this->assertSame($representation[$name], $states[$leaf['id']]['value'] ?? null);
                $compared[] = $name;
            }
            foreach ($names as $name) {
                $this->assertContains($name, $compared);
            }
        }
        $settings = $this->decode($this->apiGet("cms/pages/$pageID/schema", ['variant' => 'settings']));
        $states = $this->indexStatesByName($settings['state']['fields'] ?? []);
        $this->assertSame(true, $states['ShowInMenus']['value'] ?? null);
        $this->assertSame([$this->groupID], $states['ViewerGroups']['value'] ?? null);
    }

    public function testNewRecordSchemaHoldsTypedStateValueForUploadHasOne(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('linkfield/links/new/schema', ['context' => ['class' => FileLink::class]]);
        $body = $this->decode($response);
        $entries = array_values(array_filter(
            $this->collectStates($body['state']['fields'] ?? []),
            fn (array $state) => ($state['name'] ?? null) === 'FileID'
        ));
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $entries);
        $this->assertContains($entries[0]['value'] ?? 'missing', [0, null]);
    }

    public function testSiteConfigReadsViewerGroupsAsIDListEqualToSchemaState(): void
    {
        $siteConfig = SiteConfig::current_site_config();
        $siteConfig->CanViewType = 'OnlyTheseUsers';
        $siteConfig->write();
        $siteConfig->ViewerGroups()->add($this->groupID);
        $this->actAs('admin');
        $recordResponse = $this->apiGet('siteconfig/site-config');
        $schemaResponse = $this->apiGet('siteconfig/site-config/schema');
        $record = $this->decode($recordResponse);
        $states = $this->indexStatesByName($this->decode($schemaResponse)['state']['fields'] ?? []);
        $this->assertSame(200, $recordResponse->getStatusCode());
        $this->assertSame(200, $schemaResponse->getStatusCode());
        $this->assertSame([$this->groupID], $record['ViewerGroups'] ?? null);
        $this->assertSame([$this->groupID], $states['ViewerGroups']['value'] ?? null);
    }

    public function testRepresentationSentBackAsPatchIsAccepted(): void
    {
        $this->actAs('admin');
        $sent = $this->decode($this->apiGet("schema-test/schema-keys-records/{$this->fullID}"));
        unset($sent['ID'], $sent['meta'], $sent['links']);
        $response = $this->apiPatch("schema-test/schema-keys-records/{$this->fullID}", $sent);
        $body = $this->decode($response);
        $this->assertEqualsCanonicalizing(['Title', 'ImageID', 'Groups'], array_keys($sent));
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Full', $body['Title'] ?? null);
        $this->assertSame($this->imageID, $body['ImageID'] ?? null);
        $this->assertSame([$this->groupID], $body['Groups'] ?? null);
    }

    public function testPageContentRepresentationRoundTrips(): void
    {
        $pageID = $this->createPage();
        $this->actAs('admin');
        $sent = $this->decode($this->apiGet("cms/pages/$pageID"));
        unset($sent['ID'], $sent['meta'], $sent['links']);
        $response = $this->apiPatch("cms/pages/$pageID", $sent);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        foreach ($sent as $key => $value) {
            $this->assertSame($value, $body[$key] ?? null);
        }
    }

    public function testOldFormNameOfRenamedFieldIsNotWritable(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("schema-test/schema-keys-records/{$this->emptyID}", ['Image' => $this->imageID]);
        $this->assertApiError($response, 422, 'field_not_writable', 'Image');
        $this->assertSame(0, (int) SchemaKeysRecord::get()->byID($this->emptyID)->ImageID);
    }

    private function createPage(): int
    {
        $page = Page::create([
            'Title' => 'Schema Write Page',
            'URLSegment' => 'schema-write-page',
            'ShowInMenus' => true,
            'Content' => '<p>Hello</p>',
            'CanViewType' => 'OnlyTheseUsers',
        ]);
        $page->write();
        $page->ViewerGroups()->add($this->groupID);
        return $page->ID;
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }

    private function collectLeaves(array $fields): array
    {
        $leaves = [];
        foreach ($fields as $field) {
            if (!empty($field['children'])) {
                $leaves = array_merge($leaves, $this->collectLeaves($field['children']));
            } else {
                $leaves[] = $field;
            }
        }
        return $leaves;
    }

    private function collectStates(array $states): array
    {
        $collected = [];
        foreach ($states as $state) {
            $collected[] = $state;
            $collected = array_merge($collected, $this->collectStates($state['children'] ?? []));
        }
        return $collected;
    }

    private function indexStatesByID(array $states): array
    {
        $indexed = [];
        foreach ($this->collectStates($states) as $state) {
            $indexed[$state['id'] ?? ''] = $state;
        }
        return $indexed;
    }

    private function indexStatesByName(array $states): array
    {
        $indexed = [];
        foreach ($this->collectStates($states) as $state) {
            $indexed[$state['name'] ?? ''] = $state;
        }
        return $indexed;
    }
}
