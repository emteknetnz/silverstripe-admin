<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\SiteConfig\SiteConfig;

class ListBatchTest extends ApiTestCase
{
    private int $pageAID = 0;

    private int $pageBID = 0;

    private int $pageCID = 0;

    private int $pageDID = 0;

    private int $memberOneID = 0;

    private int $memberTwoID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $outsiders = Group::create(['Title' => 'list-batch-outsiders']);
        $outsiders->write();
        $pageA = Page::create(['Title' => 'Alpha', 'URLSegment' => 'list-batch-alpha']);
        $pageA->write();
        $pageA->publishRecursive();
        $pageB = Page::create(['Title' => 'Beta', 'URLSegment' => 'list-batch-beta']);
        $pageB->write();
        $pageB->publishRecursive();
        $pageC = Page::create([
            'Title' => 'Hidden',
            'URLSegment' => 'list-batch-hidden',
            'CanViewType' => 'OnlyTheseUsers',
        ]);
        $pageC->write();
        $pageC->ViewerGroups()->add($outsiders);
        $pageD = Page::create([
            'Title' => 'Locked',
            'URLSegment' => 'list-batch-locked',
            'CanViewType' => 'Inherit',
            'CanEditType' => 'OnlyTheseUsers',
        ]);
        $pageD->write();
        $pageD->EditorGroups()->add($outsiders);
        $memberOne = Member::create(['FirstName' => 'One', 'Email' => 'one@list-batch.test']);
        $memberOne->write();
        $memberTwo = Member::create(['FirstName' => 'Two', 'Email' => 'two@list-batch.test']);
        $memberTwo->write();
        $this->pageAID = $pageA->ID;
        $this->pageBID = $pageB->ID;
        $this->pageCID = $pageC->ID;
        $this->pageDID = $pageD->ID;
        $this->memberOneID = $memberOne->ID;
        $this->memberTwoID = $memberTwo->ID;
    }

    public function testEditorListBatchChangesBothDraftsAndNotLive(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch('cms/pages', ['items' => [
            ['ID' => $this->pageAID, 'Title' => 'Alpha New'],
            ['ID' => $this->pageBID, 'Title' => 'Beta New'],
        ]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(['errors', 'items'], $keys);
        $this->assertSame([], $body['errors']);
        $this->assertCount(2, $body['items']);
        $this->assertSame($this->pageAID, $body['items'][0]['ID']);
        $this->assertSame('Alpha New', $body['items'][0]['Title']);
        $this->assertSame($this->pageBID, $body['items'][1]['ID']);
        $this->assertSame('Beta New', $body['items'][1]['Title']);
        foreach ($body['items'] as $item) {
            $this->assertStringEndsWith("/admin/api/cms/pages/{$item['ID']}/schema", $item['links']['schema']);
        }
        $this->assertSame('Alpha New', $this->readRow('SiteTree', $this->pageAID)['Title']);
        $this->assertSame('Beta New', $this->readRow('SiteTree', $this->pageBID)['Title']);
        $this->assertSame('Alpha', $this->readRow('SiteTree_Live', $this->pageAID)['Title']);
        $this->assertSame('Beta', $this->readRow('SiteTree_Live', $this->pageBID)['Title']);
    }

    public function testItemWithParentIDFailsAlone(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch('cms/pages', ['items' => [
            ['ID' => $this->pageAID, 'Title' => 'Alpha New'],
            ['ID' => $this->pageBID, 'Title' => 'Beta New', 'ParentID' => $this->pageAID],
        ]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $body['items']);
        $this->assertSame($this->pageAID, $body['items'][0]['ID']);
        $this->assertCount(1, $body['errors']);
        $error = $body['errors'][0];
        $this->assertSame('field_not_writable', $error['code']);
        $this->assertSame('ParentID', $error['field']);
        $this->assertSame(1, $error['index']);
        $this->assertSame($this->pageBID, $error['id']);
        $this->assertSame('error', $error['type']);
        $this->assertIsString($error['value']);
        $this->assertNotSame('', $error['value']);
        $this->assertSame('Alpha New', $this->readRow('SiteTree', $this->pageAID)['Title']);
        $rowB = $this->readRow('SiteTree', $this->pageBID);
        $this->assertSame('Beta', $rowB['Title']);
        $this->assertSame(0, (int) $rowB['ParentID']);
    }

    public function testHiddenAndMissingPagesAreNotFoundWithOneMessage(): void
    {
        $this->actAs('editor');
        $missingID = $this->pageDID + 100000;
        $response = $this->apiPatch('cms/pages', ['items' => [
            ['ID' => $this->pageCID, 'Title' => 'X'],
            ['ID' => $missingID, 'Title' => 'Y'],
        ]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $body['items']);
        $this->assertCount(2, $body['errors']);
        $this->assertSame('not_found', $body['errors'][0]['code']);
        $this->assertSame(0, $body['errors'][0]['index']);
        $this->assertSame($this->pageCID, $body['errors'][0]['id']);
        $this->assertSame('not_found', $body['errors'][1]['code']);
        $this->assertSame(1, $body['errors'][1]['index']);
        $this->assertSame($missingID, $body['errors'][1]['id']);
        $this->assertSame($body['errors'][0]['value'], $body['errors'][1]['value']);
        $this->assertStringNotContainsString('Hidden', $response->getBody());
        $this->assertSame('Hidden', $this->readRow('SiteTree', $this->pageCID)['Title']);
    }

    public function testViewableButNotEditablePageIsForbiddenForThatItem(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch('cms/pages', ['items' => [
            ['ID' => $this->pageAID, 'Title' => 'Alpha New'],
            ['ID' => $this->pageDID, 'Title' => 'Unlocked'],
        ]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $body['items']);
        $this->assertSame($this->pageAID, $body['items'][0]['ID']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame('forbidden', $body['errors'][0]['code']);
        $this->assertSame(1, $body['errors'][0]['index']);
        $this->assertSame($this->pageDID, $body['errors'][0]['id']);
        $this->assertSame('Alpha New', $this->readRow('SiteTree', $this->pageAID)['Title']);
        $this->assertSame('Locked', $this->readRow('SiteTree', $this->pageDID)['Title']);
    }

    public function testDuplicateEmailFailsThatMemberAlone(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPatch('framework/members', ['items' => [
            ['ID' => $this->memberOneID, 'Email' => 'two@list-batch.test'],
            ['ID' => $this->memberTwoID, 'FirstName' => 'Second'],
        ]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $body['items']);
        $this->assertSame($this->memberTwoID, $body['items'][0]['ID']);
        $this->assertSame('Second', $body['items'][0]['FirstName']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame('validation_failed', $body['errors'][0]['code']);
        $this->assertSame(0, $body['errors'][0]['index']);
        $this->assertSame($this->memberOneID, $body['errors'][0]['id']);
        $this->assertSame('one@list-batch.test', Member::get()->byID($this->memberOneID)->Email);
        $this->assertSame('Second', Member::get()->byID($this->memberTwoID)->FirstName);
    }

    public function testMembersWithoutSudoModeAreRefusedBeforeItemsAreRead(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch('framework/members', ['items' => [
            ['ID' => $this->memberTwoID, 'FirstName' => 'Second'],
        ]]);
        $this->assertApiError($response, 403, 'sudo_required');
        $this->assertSame('Two', Member::get()->byID($this->memberTwoID)->FirstName);
        $malformed = $this->apiPatch('framework/members', ['items' => []]);
        $this->assertApiError($malformed, 403, 'sudo_required');
    }

    public static function provideMalformedItemsAreRefused(): array
    {
        return [
            'no items' => ['case' => 'no items'],
            'item without ID' => ['case' => 'item without ID'],
            'repeated ID' => ['case' => 'repeated ID'],
            'ID not a positive whole number' => ['case' => 'ID not a positive whole number'],
            '101 items' => ['case' => '101 items'],
        ];
    }

    #[DataProvider('provideMalformedItemsAreRefused')]
    public function testMalformedItemsAreRefused(string $case): void
    {
        $this->actAs('editor');
        $first = ['ID' => $this->pageAID, 'Title' => 'Alpha New'];
        $items = match ($case) {
            'no items' => [],
            'item without ID' => [$first, ['Title' => 'No ID']],
            'repeated ID' => [$first, ['ID' => $this->pageAID, 'Title' => 'Again']],
            'ID not a positive whole number' => [$first, ['ID' => 0, 'Title' => 'Zero']],
            '101 items' => array_merge([$first], array_map(
                fn (int $offset) => ['ID' => $this->pageAID + 100000 + $offset, 'Title' => 'X'],
                range(1, 100)
            )),
        };
        $response = $this->apiPatch('cms/pages', ['items' => $items]);
        $this->assertApiError($response, 422, 'validation_failed', 'items');
        $this->assertSame('Alpha', $this->readRow('SiteTree', $this->pageAID)['Title']);
    }

    public function testKeyOtherThanItemsIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch('cms/pages', [
            'items' => [['ID' => $this->pageAID, 'Title' => 'Alpha New']],
            'Title' => 'Stray',
        ]);
        $this->assertApiError($response, 422, 'field_not_writable', 'Title');
        $this->assertSame('Alpha', $this->readRow('SiteTree', $this->pageAID)['Title']);
    }

    public function testSingletonPatchStillWritesItsRecord(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch('siteconfig/site-config', ['Title' => 'Batch Site']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Batch Site', $body['Title']);
        $id = SiteConfig::current_site_config()->ID;
        $this->assertSame('Batch Site', $this->readRow('SiteConfig', $id)['Title']);
    }

    public function testSingletonBodyWithItemsIsRefused(): void
    {
        $this->actAs('admin');
        $id = SiteConfig::current_site_config()->ID;
        $before = $this->readRow('SiteConfig', $id)['Title'];
        $response = $this->apiPatch('siteconfig/site-config', ['items' => [['ID' => $id, 'Title' => 'Batch Site']]]);
        $this->assertApiError($response, 422, 'field_not_writable', 'items');
        $this->assertSame($before, $this->readRow('SiteConfig', $id)['Title']);
    }

    public function testSingleRecordPatchStillAnswersARecord(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->pageAID}", ['Title' => 'Alpha Single']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->pageAID, $body['ID']);
        $this->assertSame('Alpha Single', $body['Title']);
        $this->assertArrayNotHasKey('items', $body);
        $this->assertSame('Alpha Single', $this->readRow('SiteTree', $this->pageAID)['Title']);
    }

    public function testListBatchNeedsTheCsrfToken(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch('cms/pages', ['items' => [['ID' => $this->pageAID, 'Title' => 'Alpha New']]], false);
        $this->assertApiError($response, 403, 'invalid_csrf_token');
        $this->assertSame('Alpha', $this->readRow('SiteTree', $this->pageAID)['Title']);
    }

    private function readRow(string $table, int $id): array
    {
        return DB::prepared_query('SELECT * FROM "' . $table . '" WHERE "ID" = ?', [$id])->record();
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode($response->getBody(), true);
    }
}
