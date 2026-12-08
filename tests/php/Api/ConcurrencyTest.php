<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DB;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Group;
use SilverStripe\UserForms\Model\EditableFormField;
use SilverStripe\UserForms\Model\EditableFormField\EditableTextField;
use SilverStripe\UserForms\Model\UserDefinedForm;
use SilverStripe\Versioned\Versioned;
use stdClass;

class ConcurrencyTest extends ApiTestCase
{
    private const TOKEN_PATTERN = '/^"[0-9a-f]+"$/';

    private int $pageAID = 0;

    private int $pageBID = 0;

    private int $editorGroupID = 0;

    private int $extraGroupID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $extra = Group::create(['Title' => 'concurrency-extra']);
        $extra->write();
        $this->extraGroupID = $extra->ID;
        $this->editorGroupID = Group::get()->filter('Title', 'api-editor')->first()->ID;
        // Page B is written first: the first page in an empty table keeps Sort 0, so each later write would change it
        $pageB = Page::create(['Title' => 'B0', 'URLSegment' => 'concurrency-b']);
        $pageB->write();
        $this->pageBID = $pageB->ID;
        $pageA = Page::create(['Title' => 'A', 'URLSegment' => 'concurrency-a', 'CanViewType' => 'OnlyTheseUsers']);
        $pageA->write();
        $pageA->ViewerGroups()->add($this->editorGroupID);
        $this->pageAID = $pageA->ID;
    }

    protected function tearDown(): void
    {
        DBDatetime::clear_mock_now();
        parent::tearDown();
    }

    public function testRecordGetHasEtagHeaderEqualToMetaEtag(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageAID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $response->getHeader('ETag') ?? '');
        $this->assertSame($response->getHeader('ETag'), $body['meta']['etag'] ?? null);
    }

    public function testSchemaGetHasSameEtagAsRecordPerVariant(): void
    {
        $this->actAs('editor');
        $record = $this->apiGet("cms/pages/{$this->pageAID}");
        $schema = $this->apiGet("cms/pages/{$this->pageAID}/schema");
        $settingsRecord = $this->apiGet("cms/pages/{$this->pageAID}", ['variant' => 'settings']);
        $settingsSchema = $this->apiGet("cms/pages/{$this->pageAID}/schema", ['variant' => 'settings']);
        foreach ([$record, $schema, $settingsRecord, $settingsSchema] as $response) {
            $this->assertSame(200, $response->getStatusCode());
        }
        $token = $record->getHeader('ETag') ?? '';
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $token);
        $this->assertSame($token, $schema->getHeader('ETag'));
        $schemaBody = $this->decode($schema);
        $this->assertSame($token, $schemaBody['etag'] ?? null);
        $this->assertArrayHasKey('schema', $schemaBody);
        $this->assertArrayHasKey('state', $schemaBody);
        $settingsToken = $settingsRecord->getHeader('ETag') ?? '';
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $settingsToken);
        $this->assertSame($settingsToken, $settingsSchema->getHeader('ETag'));
        $this->assertSame($settingsToken, $this->decode($settingsSchema)['etag'] ?? null);
    }

    public function testPatchWithCurrentIfMatchSavesAndAnswersNewToken(): void
    {
        $this->actAs('editor');
        $oldToken = $this->apiGet("cms/pages/{$this->pageAID}")->getHeader('ETag') ?? '';
        $response = $this->apiPatch("cms/pages/{$this->pageAID}", ['Title' => 'B'], true, ['If-Match' => $oldToken]);
        $body = $this->decode($response);
        $newToken = $response->getHeader('ETag') ?? '';
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('B', $body['Title']);
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $newToken);
        $this->assertNotSame($oldToken, $newToken);
        $this->assertSame($newToken, $body['meta']['etag'] ?? null);
    }

    public function testPatchWithOldTokenIsEditConflictAndChangesNothing(): void
    {
        $this->actAs('editor');
        $oldToken = $this->apiGet("cms/pages/{$this->pageAID}")->getHeader('ETag') ?? '';
        $first = $this->apiPatch("cms/pages/{$this->pageAID}", ['Title' => 'B'], true, ['If-Match' => $oldToken]);
        $currentToken = $first->getHeader('ETag') ?? '';
        $response = $this->apiPatch("cms/pages/{$this->pageAID}", ['Title' => 'C'], true, ['If-Match' => $oldToken]);
        $this->assertApiError($response, 412, 'edit_conflict');
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $response->getHeader('ETag') ?? '');
        $this->assertSame($currentToken, $response->getHeader('ETag'));
        $this->assertSame('B', $this->readRow('SiteTree', $this->pageAID)['Title']);
    }

    public function testSettingsManyManySaveChangesSettingsToken(): void
    {
        $this->actAs('editor');
        $oldToken = $this->apiGet("cms/pages/{$this->pageAID}", ['variant' => 'settings'])->getHeader('ETag') ?? '';
        $versionBefore = $this->readRow('SiteTree', $this->pageAID)['Version'];
        $groupIDs = [$this->editorGroupID, $this->extraGroupID];
        $response = $this->apiPatch("cms/pages/{$this->pageAID}?variant=settings", ['ViewerGroups' => $groupIDs]);
        $newToken = $response->getHeader('ETag') ?? '';
        $this->assertSame(200, $response->getStatusCode());
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $newToken);
        $this->assertNotSame($oldToken, $newToken);
        $this->assertSame($versionBefore, $this->readRow('SiteTree', $this->pageAID)['Version']);
        $this->assertSame($newToken, $this->apiGet("cms/pages/{$this->pageAID}", ['variant' => 'settings'])->getHeader('ETag'));
        $result = DB::prepared_query('SELECT "GroupID" FROM "SiteTree_ViewerGroups" WHERE "SiteTreeID" = ?', [$this->pageAID]);
        $saved = array_map('intval', $result->column());
        sort($groupIDs);
        sort($saved);
        $this->assertSame($groupIDs, $saved);
    }

    public function testContentEditLeavesSettingsTokenUnchanged(): void
    {
        $this->actAs('editor');
        $settingsToken = $this->apiGet("cms/pages/{$this->pageAID}", ['variant' => 'settings'])->getHeader('ETag') ?? '';
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $settingsToken);
        $patch = $this->apiPatch("cms/pages/{$this->pageAID}", ['Title' => 'Changed']);
        $this->assertSame(200, $patch->getStatusCode());
        $this->assertSame($settingsToken, $this->apiGet("cms/pages/{$this->pageAID}", ['variant' => 'settings'])->getHeader('ETag'));
    }

    public function testPatchWithoutIfMatchPassesUnlessRequired(): void
    {
        $this->actAs('editor');
        $free = $this->apiPatch("cms/pages/{$this->pageAID}", ['Title' => 'Free']);
        $this->assertSame(200, $free->getStatusCode());
        $this->assertSame('Free', $this->decode($free)['Title']);
        Config::modify()->set(ApiController::class, 'require_if_match', true);
        $response = $this->apiPatch("cms/pages/{$this->pageAID}", ['Title' => 'Locked out']);
        $this->assertApiError($response, 428, 'precondition_required');
        $this->assertSame('Free', $this->readRow('SiteTree', $this->pageAID)['Title']);
    }

    public function testIfMatchStarPasses(): void
    {
        $this->actAs('editor');
        Config::modify()->set(ApiController::class, 'require_if_match', true);
        $response = $this->apiPatch("cms/pages/{$this->pageAID}", ['Title' => 'Star'], true, ['If-Match' => '*']);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Star', $this->decode($response)['Title']);
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $response->getHeader('ETag') ?? '');
    }

    public function testCheckRunsAfterAccessAndBeforeBodyValidation(): void
    {
        $this->actAs('editor');
        $stale = ['If-Match' => '"stale"'];
        $invalidBody = $this->apiPatch("cms/pages/{$this->pageAID}", ['Nope' => 1], true, $stale);
        $this->assertApiError($invalidBody, 412, 'edit_conflict');
        $this->actAs('viewer');
        $forbidden = $this->apiPatch("cms/pages/{$this->pageBID}", ['Title' => 'x'], true, $stale);
        $this->assertApiError($forbidden, 403, 'forbidden');
        $this->assertSame('B0', $this->readRow('SiteTree', $this->pageBID)['Title']);
    }

    public function testActionWithStaleTokenIsEditConflictAndDoesNotPublish(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->pageAID}:publish", new stdClass(), true, ['If-Match' => '"stale"']);
        $this->assertApiError($response, 412, 'edit_conflict');
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $response->getHeader('ETag') ?? '');
        $live = DB::prepared_query('SELECT COUNT(*) FROM "SiteTree_Live" WHERE "ID" = ?', [$this->pageAID])->value();
        $this->assertSame(0, (int) $live);
    }

    public function testActionWithCurrentTokenAnswersRecordWithUnchangedToken(): void
    {
        $this->actAs('editor');
        $oldToken = $this->apiGet("cms/pages/{$this->pageAID}")->getHeader('ETag') ?? '';
        $response = $this->apiPost("cms/pages/{$this->pageAID}:publish", new stdClass(), true, ['If-Match' => $oldToken]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('published', $body['meta']['status'] ?? null);
        $this->assertSame($body['meta']['etag'] ?? null, $response->getHeader('ETag'));
        $this->assertSame($oldToken, $response->getHeader('ETag'));
        $live = DB::prepared_query('SELECT COUNT(*) FROM "SiteTree_Live" WHERE "ID" = ?', [$this->pageAID])->value();
        $this->assertSame(1, (int) $live);
    }

    public function testCreateAnswersEtagEqualToMetaEtag(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('cms/pages', ['ClassName' => 'Page', 'Title' => 'Fresh concurrency']);
        $body = $this->decode($response);
        $token = $response->getHeader('ETag') ?? '';
        $this->assertSame(201, $response->getStatusCode());
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $token);
        $this->assertSame($token, $body['meta']['etag'] ?? null);
        $this->assertSame($token, $this->apiGet("cms/pages/{$body['ID']}")->getHeader('ETag'));
    }

    public function testRelationWriteWithStaleParentTokenIsEditConflict(): void
    {
        $form = UserDefinedForm::create(['Title' => 'Concurrency form', 'URLSegment' => 'concurrency-form']);
        $form->write();
        $form->createInitialFormStep(true);
        $email = EditableTextField::create(['Title' => 'Email', 'Name' => 'EmailField', 'Sort' => 2]);
        $form->Fields()->add($email);
        $this->actAs('admin');
        $currentToken = $this->apiGet("cms/pages/{$form->ID}")->getHeader('ETag') ?? '';
        $path = "cms/pages/{$form->ID}/fields/{$email->ID}";
        $stale = $this->apiDelete($path, true, ['If-Match' => '"stale"']);
        $this->assertApiError($stale, 412, 'edit_conflict');
        $this->assertNotNull(EditableFormField::get()->byID($email->ID));
        $current = $this->apiDelete($path, true, ['If-Match' => $currentToken]);
        $this->assertSame(204, $current->getStatusCode());
        $this->assertNull(Versioned::get_by_stage(EditableFormField::class, Versioned::DRAFT)->byID($email->ID));
    }

    public function testListBatchStaleIfMatchFailsThatItemAlone(): void
    {
        $this->actAs('editor');
        $items = [
            ['ID' => $this->pageAID, 'ifMatch' => '"stale"', 'Title' => 'x'],
            ['ID' => $this->pageBID, 'Title' => 'y'],
        ];
        $response = $this->apiPatch('cms/pages', ['items' => $items]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $body['errors']);
        $this->assertSame('edit_conflict', $body['errors'][0]['code'] ?? null);
        $this->assertSame(0, $body['errors'][0]['index'] ?? null);
        $this->assertSame($this->pageAID, $body['errors'][0]['id'] ?? null);
        $this->assertArrayNotHasKey('field', $body['errors'][0]);
        $this->assertCount(1, $body['items']);
        $this->assertSame($this->pageBID, $body['items'][0]['ID']);
        $this->assertSame('y', $body['items'][0]['Title']);
        $this->assertSame('A', $this->readRow('SiteTree', $this->pageAID)['Title']);
        $this->assertSame('y', $this->readRow('SiteTree', $this->pageBID)['Title']);
    }

    public function testListBatchMatchingIfMatchIsStrippedAndItemSaves(): void
    {
        $this->actAs('editor');
        $oldToken = $this->apiGet("cms/pages/{$this->pageBID}")->getHeader('ETag') ?? '';
        $items = [['ID' => $this->pageBID, 'ifMatch' => $oldToken, 'Title' => 'Matched']];
        $response = $this->apiPatch('cms/pages', ['items' => $items]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $body['errors']);
        $this->assertSame('Matched', $body['items'][0]['Title'] ?? null);
        $newToken = $body['items'][0]['meta']['etag'] ?? '';
        $this->assertMatchesRegularExpression(ConcurrencyTest::TOKEN_PATTERN, $newToken);
        $this->assertNotSame($oldToken, $newToken);
    }

    public function testRecordGetIsNeverAnswered304(): void
    {
        $this->actAs('editor');
        $token = $this->apiGet("cms/pages/{$this->pageAID}")->getHeader('ETag') ?? '';
        $response = $this->apiGet("cms/pages/{$this->pageAID}", [], ['If-None-Match' => $token]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->pageAID, $this->decode($response)['ID']);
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
