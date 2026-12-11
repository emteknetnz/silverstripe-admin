<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Shortcodes\FileLink;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Security\Member;
use SilverStripe\UserForms\Model\EditableCustomRule;
use SilverStripe\Versioned\ChangeSet;
use SilverStripe\Versioned\ChangeSetItem;
use SilverStripe\Versioned\Versioned;
use stdClass;

class CampaignsApiTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate('CampaignsApiTest');
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    public function testCreateCampaign(): void
    {
        $this->logInWithPermission('CMS_ACCESS_CampaignAdmin');
        $response = $this->apiPost('versioned/change-sets', ['ClassName' => ChangeSet::class, 'Name' => 'Spring']);
        $body = $this->decode($response);
        $this->assertSame(201, $response->getStatusCode());
        $this->assertSame('Spring', $body['Name'] ?? null);
        $this->assertSame('open', $body['State'] ?? null);
        $this->assertIsInt($body['ID'] ?? null);
        $this->assertGreaterThan(0, $body['ID']);
        $this->assertStringEndsWith('/admin/api/versioned/change-sets/' . $body['ID'], (string) $response->getHeader('Location'));
        $set = ChangeSet::get()->byID($body['ID']);
        $this->assertSame('open', $set->State);
        $this->assertEmpty($set->IsInferred);
    }

    public function testCreateRequiresCampaignAdmin(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('versioned/change-sets', ['ClassName' => ChangeSet::class, 'Name' => 'Spring']);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame(0, ChangeSet::get()->filter('Name', 'Spring')->count());
    }

    public function testListRequiresCampaignAdmin(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('versioned/change-sets');
        $this->assertApiError($response, 403, 'forbidden');
    }

    public function testAddItemMakesOneExplicitItem(): void
    {
        $set = $this->createSet();
        $page = $this->createDraftPage();
        $this->logInWithPermission($this->pagePermissions());
        $response = $this->apiPost("versioned/change-sets/{$set->ID}:add-item", ['resource' => 'cms/pages', 'id' => $page->ID]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($set->ID, $this->decode($response)['ID'] ?? null);
        $list = $this->apiGet("versioned/change-sets/{$set->ID}/items");
        $body = $this->decode($list);
        $itemID = ChangeSetItem::get()->filter('ChangeSetID', $set->ID)->first()->ID;
        $this->assertSame(200, $list->getStatusCode());
        $this->assertSame(1, $body['total'] ?? null);
        $this->assertSame([
            [
                'ID' => $itemID,
                'Title' => 'Spring page',
                'ChangeType' => 'created',
                'Added' => 'explicitly',
                'object' => ['className' => SiteTree::class, 'id' => $page->ID, 'resource' => 'cms/pages'],
                'referencedBy' => [],
            ],
        ], $body['items'] ?? null);
        $this->assertStringContainsString('private', (string) $list->getHeader('Cache-Control'));
    }

    public function testOwningPageBringsImplicitItem(): void
    {
        $set = $this->createSet();
        $file = $this->createDraftFile();
        $page = $this->createOwningPage($file);
        $this->logInWithPermission($this->pagePermissions());
        $response = $this->apiPost("versioned/change-sets/{$set->ID}:add-item", ['resource' => 'cms/pages', 'id' => $page->ID]);
        $this->assertSame(200, $response->getStatusCode());
        $list = $this->apiGet("versioned/change-sets/{$set->ID}/items");
        $body = $this->decode($list);
        $items = $body['items'] ?? [];
        $this->assertSame(200, $list->getStatusCode());
        $this->assertSame(3, $body['total'] ?? null);
        $this->assertSame('explicitly', $items[0]['Added'] ?? null);
        $this->assertSame($page->ID, $items[0]['object']['id'] ?? null);
        $this->assertSame('cms/pages', $items[0]['object']['resource'] ?? null);
        $this->assertSame([], $items[0]['referencedBy'] ?? null);
        $this->assertSame([
            'ID' => $items[1]['ID'] ?? null,
            'Title' => 'Campaign file',
            'ChangeType' => 'created',
            'Added' => 'implicitly',
            'object' => ['className' => File::class, 'id' => $file->ID, 'resource' => 'assets/files'],
            'referencedBy' => [$items[0]['ID'] ?? null],
        ], $items[1] ?? null);
        $this->assertSame(['className' => FileLink::class, 'id' => 1, 'resource' => null], $items[2]['object'] ?? null);
        $this->assertSame('implicitly', $items[2]['Added'] ?? null);
    }

    public function testItemOfUnservedClassHasNullResource(): void
    {
        $set = $this->createSet();
        $this->logInWithPermission('ADMIN');
        $rule = EditableCustomRule::create();
        $rule->write();
        $set->addObject($rule);
        $this->logInWithPermission('CMS_ACCESS_CampaignAdmin');
        $response = $this->apiGet("versioned/change-sets/{$set->ID}/items");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(1, $body['total'] ?? null);
        $this->assertSame(['className' => EditableCustomRule::class, 'id' => $rule->ID, 'resource' => null], $body['items'][0]['object'] ?? null);
        $this->assertSame('explicitly', $body['items'][0]['Added'] ?? null);
    }

    public function testAddItemRefusesUnversionedClass(): void
    {
        $set = $this->createSet();
        $member = Member::get()->first();
        $this->logInWithPermission('CMS_ACCESS_CampaignAdmin');
        $response = $this->apiPost("versioned/change-sets/{$set->ID}:add-item", ['resource' => 'framework/members', 'id' => $member->ID]);
        $this->assertApiError($response, 422, 'not_versioned', 'resource');
        $this->assertSame(0, ChangeSetItem::get()->filter('ChangeSetID', $set->ID)->count());
    }

    public function testAddItemAnswersMissingAndHiddenRecordTheSame(): void
    {
        $set = $this->createSet();
        $page = $this->createDraftPage();
        $this->logInWithPermission('CMS_ACCESS_CampaignAdmin');
        $missing = $this->apiPost("versioned/change-sets/{$set->ID}:add-item", ['resource' => 'cms/pages', 'id' => 999999]);
        $hidden = $this->apiPost("versioned/change-sets/{$set->ID}:add-item", ['resource' => 'cms/pages', 'id' => $page->ID]);
        $this->assertApiError($missing, 422, 'validation_failed', 'id');
        $this->assertApiError($hidden, 422, 'validation_failed', 'id');
        $this->assertSame($this->decode($missing)['errors'][0]['value'] ?? null, $this->decode($hidden)['errors'][0]['value'] ?? null);
        $this->assertSame(0, ChangeSetItem::get()->filter('ChangeSetID', $set->ID)->count());
    }

    public function testAddItemRefusesUnknownResource(): void
    {
        $set = $this->createSet();
        $this->logInWithPermission($this->pagePermissions());
        $response = $this->apiPost("versioned/change-sets/{$set->ID}:add-item", ['resource' => 'cms/nothing', 'id' => 1]);
        $this->assertApiError($response, 422, 'validation_failed', 'resource');
    }

    public function testRemoveItemRemovesImplicitItemsToo(): void
    {
        [$set, $explicit] = $this->createSetWithOwningPage();
        $this->logInWithPermission($this->pagePermissions());
        $response = $this->apiPost("versioned/change-sets/{$set->ID}:remove-item", ['item' => $explicit->ID]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($set->ID, $this->decode($response)['ID'] ?? null);
        $list = $this->apiGet("versioned/change-sets/{$set->ID}/items");
        $body = $this->decode($list);
        $this->assertSame(200, $list->getStatusCode());
        $this->assertSame(0, $body['total'] ?? null);
        $this->assertSame([], $body['items'] ?? null);
    }

    public function testRemoveItemRefusesImplicitItem(): void
    {
        [$set, $explicit] = $this->createSetWithOwningPage();
        $implicit = ChangeSetItem::get()->filter('ChangeSetID', $set->ID)->exclude('ID', $explicit->ID)->first();
        $this->logInWithPermission($this->pagePermissions());
        $response = $this->apiPost("versioned/change-sets/{$set->ID}:remove-item", ['item' => $implicit->ID]);
        $this->assertApiError($response, 422, 'validation_failed', 'item');
        $this->assertSame(3, ChangeSetItem::get()->filter('ChangeSetID', $set->ID)->count());
    }

    public function testPublishPublishesSetAndPage(): void
    {
        $set = $this->createSet();
        $page = $this->createDraftPage();
        $this->addToSet($set, $page);
        $this->logInWithPermission($this->pagePermissions());
        $response = $this->apiPost("versioned/change-sets/{$set->ID}:publish", new stdClass());
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($set->ID, $body['ID'] ?? null);
        $this->assertSame('published', $body['State'] ?? null);
        $this->assertSame('published', ChangeSet::get()->byID($set->ID)->State);
        $this->assertNotNull(Versioned::get_by_stage(SiteTree::class, Versioned::LIVE)->byID($page->ID));
    }

    public function testPublishAgainIsNotOpen(): void
    {
        $set = $this->createSet();
        $page = $this->createDraftPage();
        $this->addToSet($set, $page);
        $this->logInWithPermission($this->pagePermissions());
        $first = $this->apiPost("versioned/change-sets/{$set->ID}:publish", new stdClass());
        $this->assertSame(200, $first->getStatusCode());
        $second = $this->apiPost("versioned/change-sets/{$set->ID}:publish", new stdClass());
        $this->assertApiError($second, 422, 'not_open');
    }

    public function testPublishWithNoItemsHasNoChanges(): void
    {
        $set = $this->createSet();
        $this->logInWithPermission('CMS_ACCESS_CampaignAdmin');
        $response = $this->apiPost("versioned/change-sets/{$set->ID}:publish", new stdClass());
        $this->assertApiError($response, 422, 'no_changes');
        $this->assertSame('open', ChangeSet::get()->byID($set->ID)->State);
    }

    public function testInferredSetIsNotInTheApi(): void
    {
        $spring = $this->createSet();
        $this->logInWithPermission('ADMIN');
        $page = Page::create(['Title' => 'Inferred page', 'URLSegment' => 'inferred-page']);
        $page->write();
        $page->publishRecursive();
        $inferred = ChangeSet::get()->filter('IsInferred', 1)->first();
        $this->assertNotNull($inferred);
        $this->logInWithPermission('CMS_ACCESS_CampaignAdmin');
        $this->assertApiError($this->apiGet("versioned/change-sets/{$inferred->ID}"), 404, 'not_found');
        $this->assertApiError($this->apiGet("versioned/change-sets/{$inferred->ID}/items"), 404, 'not_found');
        $this->assertApiError($this->apiPost("versioned/change-sets/{$inferred->ID}:publish", new stdClass()), 404, 'not_found');
        $list = $this->apiGet('versioned/change-sets');
        $body = $this->decode($list);
        $this->assertSame(200, $list->getStatusCode());
        $this->assertSame([$spring->ID], array_column($body['items'] ?? [], 'ID'));
        $this->assertSame(1, $body['total'] ?? null);
        $filtered = $this->apiGet('versioned/change-sets', ['filter' => ['IsInferred' => 1]]);
        $this->assertSame(200, $filtered->getStatusCode());
        $this->assertSame(0, $this->decode($filtered)['total'] ?? null);
    }

    public function testStateCannotBeWritten(): void
    {
        $set = $this->createSet();
        $this->logInWithPermission('CMS_ACCESS_CampaignAdmin');
        $response = $this->apiPatch("versioned/change-sets/{$set->ID}", ['State' => 'published']);
        $this->assertApiError($response, 422, 'field_not_writable', 'State');
        $this->assertSame('open', ChangeSet::get()->byID($set->ID)->State);
    }

    public static function provideNeighbourRoutesStayNotFound(): array
    {
        return [
            'changes relation of a set' => [
                'address' => 'versioned/change-sets/{set}/changes',
            ],
            'items on a page' => [
                'address' => 'cms/pages/{page}/items',
            ],
        ];
    }

    #[DataProvider('provideNeighbourRoutesStayNotFound')]
    public function testNeighbourRoutesStayNotFound(string $address): void
    {
        $set = $this->createSet();
        $page = $this->createDraftPage();
        $this->actAs('admin');
        $response = $this->apiGet(str_replace(['{set}', '{page}'], [$set->ID, $page->ID], $address));
        $this->assertApiError($response, 404, 'not_found');
    }

    private function pagePermissions(): array
    {
        return ['CMS_ACCESS_CampaignAdmin', 'CMS_ACCESS_CMSMain', 'SITETREE_EDIT_ALL'];
    }

    private function createSet(): ChangeSet
    {
        $this->logInWithPermission('ADMIN');
        $set = ChangeSet::create(['Name' => 'Spring']);
        $set->write();
        $this->logOut();
        return $set;
    }

    private function createDraftPage(): Page
    {
        $this->logInWithPermission('ADMIN');
        $page = Page::create(['Title' => 'Spring page', 'URLSegment' => 'spring-page']);
        $page->write();
        $this->logOut();
        return $page;
    }

    private function createDraftFile(): File
    {
        $this->logInWithPermission('ADMIN');
        $file = File::create(['Title' => 'Campaign file']);
        $file->setFromString('campaign', 'campaign.txt');
        $file->write();
        $this->logOut();
        return $file;
    }

    private function createOwningPage(File $file): Page
    {
        $this->logInWithPermission('ADMIN');
        $page = Page::create([
            'Title' => 'Spring page',
            'URLSegment' => 'spring-page',
            'Content' => '<p><a href="[file_link,id=' . $file->ID . ']">file</a></p>',
        ]);
        $page->write();
        $this->logOut();
        return $page;
    }

    private function addToSet(ChangeSet $set, Page $page): ChangeSetItem
    {
        $this->logInWithPermission('ADMIN');
        $set->addObject($page);
        $item = ChangeSetItem::get()->filter(['ChangeSetID' => $set->ID, 'ObjectID' => $page->ID])->first();
        $this->logOut();
        return $item;
    }

    private function createSetWithOwningPage(): array
    {
        $set = $this->createSet();
        $page = $this->createOwningPage($this->createDraftFile());
        $explicit = $this->addToSet($set, $page);
        return [$set, $explicit];
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
