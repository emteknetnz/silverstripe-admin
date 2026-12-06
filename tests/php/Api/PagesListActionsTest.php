<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;
use stdClass;

class PagesListActionsTest extends ApiTestCase
{
    private int $alphaID = 0;

    private int $alpha1ID = 0;

    private int $alpha2ID = 0;

    private int $betaID = 0;

    private int $historyID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $alpha = Page::create(['Title' => 'Alpha', 'URLSegment' => 'alpha', 'ParentID' => 0]);
        $alpha->write();
        $alpha->publishRecursive();
        $this->alphaID = $alpha->ID;
        $alpha1 = Page::create(['Title' => 'Alpha Child 1', 'URLSegment' => 'alpha-child-1', 'ParentID' => $alpha->ID]);
        $alpha1->write();
        $this->alpha1ID = $alpha1->ID;
        $alpha2 = Page::create(['Title' => 'Alpha Child 2', 'URLSegment' => 'alpha-child-2', 'ParentID' => $alpha->ID]);
        $alpha2->write();
        $this->alpha2ID = $alpha2->ID;
        $beta = Page::create(['Title' => 'Beta', 'URLSegment' => 'beta', 'ParentID' => 0]);
        $beta->write();
        $this->betaID = $beta->ID;
        $history = Page::create(['Title' => 'First', 'URLSegment' => 'history-page', 'ParentID' => $beta->ID]);
        $history->write();
        $history->Title = 'Second';
        $history->write();
        $history->publishRecursive();
        $history->Title = 'Third';
        $history->write();
        $this->historyID = $history->ID;
    }

    public function testRootListHoldsTopLevelPagesInSortOrder(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('cms/pages', ['filter' => ['ParentID' => 0]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        foreach (['items', 'total', 'limit', 'offset'] as $key) {
            $this->assertArrayHasKey($key, $body);
        }
        $this->assertSame([$this->alphaID, $this->betaID], $this->itemIDs($body));
        $this->assertSame(2, $body['total']);
        $this->assertSame(20, $body['limit']);
        $this->assertSame(0, $body['offset']);
        $this->assertSame('Alpha', $body['items'][0]['Title']);
        foreach ($body['items'] as $item) {
            $this->assertIsString($item['links']['self']);
            $this->assertStringEndsWith('/admin/api/cms/pages/' . $item['ID'], $item['links']['self']);
        }
    }

    public function testLimitAndOffsetPageTheList(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('cms/pages', ['filter' => ['ParentID' => 0], 'limit' => 1, 'offset' => 1]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([$this->betaID], $this->itemIDs($body));
        $this->assertSame(2, $body['total']);
        $this->assertSame(1, $body['limit']);
        $this->assertSame(1, $body['offset']);
    }

    public function testChildrenAreDirectChildrenOnly(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->alphaID}/children");
        $body = $this->decode($response);
        $ids = $this->itemIDs($body);
        sort($ids);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([$this->alpha1ID, $this->alpha2ID], $ids);
        $this->assertSame(2, $body['total']);
        $this->assertSame(20, $body['limit']);
        $this->assertSame(0, $body['offset']);
    }

    public function testQSearchesTheTitle(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('cms/pages', ['q' => 'Beta']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([$this->betaID], $this->itemIDs($body));
        $this->assertSame(1, $body['total']);
    }

    public function testFilterOnNonDatabaseFieldIsRefused(): void
    {
        $this->actAs('editor');
        $this->assertApiError($this->apiGet('cms/pages', ['filter' => ['Nope' => 1]]), 400, 'invalid_filter');
    }

    public function testListWithoutSectionCodeIsForbidden(): void
    {
        $this->actAs('none');
        $response = $this->apiGet('cms/pages', ['filter' => ['ParentID' => 0]]);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertStringNotContainsString('Alpha', $response->getBody());
    }

    public function testViewerCannotPublish(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPost("cms/pages/{$this->betaID}:publish", new stdClass());
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame(0, $this->countLiveRows($this->betaID));
    }

    public function testEditorPublishesDraftPage(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->betaID}:publish", new stdClass());
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
        $this->assertSame($this->betaID, $body['ID']);
        $this->assertSame(1, $this->countLiveRows($this->betaID));
        $this->assertSame('Beta', $this->readRow('SiteTree_Live', $this->betaID)['Title']);
    }

    public function testActionWithoutTokenIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->betaID}:publish", new stdClass(), false);
        $this->assertApiError($response, 403, 'invalid_csrf_token');
        $this->assertSame(0, $this->countLiveRows($this->betaID));
    }

    public function testUndeclaredActionIsNotFound(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->betaID}:nope", new stdClass());
        $this->assertApiError($response, 404, 'not_found');
        $this->assertSame(0, $this->countLiveRows($this->betaID));
    }

    public function testEditorUnpublishesPublishedPage(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->alphaID}:unpublish", new stdClass());
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->alphaID, $body['ID']);
        $this->assertSame(0, $this->countLiveRows($this->alphaID));
        $this->assertSame('Alpha', $this->readRow('SiteTree', $this->alphaID)['Title']);
    }

    public function testUnpublishingUnpublishedPageIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->betaID}:unpublish", new stdClass());
        $this->assertApiError($response, 422, 'not_published');
        $this->assertSame('Beta', $this->readRow('SiteTree', $this->betaID)['Title']);
    }

    public function testVersionsAreListedNewestFirst(): void
    {
        $versions = DB::prepared_query('SELECT "Version" FROM "SiteTree_Versions" WHERE "RecordID" = ?', [$this->historyID]);
        $rowCount = count(iterator_to_array($versions));
        $draftVersion = (int) $this->readRow('SiteTree', $this->historyID)['Version'];
        $liveVersion = (int) $this->readRow('SiteTree_Live', $this->historyID)['Version'];
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->historyID}/versions");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        foreach (['items', 'total', 'limit', 'offset'] as $key) {
            $this->assertArrayHasKey($key, $body);
        }
        $this->assertSame($rowCount, $body['total']);
        $this->assertCount($body['total'], $body['items']);
        $numbers = [];
        $publishedVersions = [];
        foreach ($body['items'] as $item) {
            $this->assertIsInt($item['version']);
            $this->assertIsBool($item['published']);
            $numbers[] = $item['version'];
            if ($item['published']) {
                $publishedVersions[] = $item['version'];
            }
        }
        $sorted = $numbers;
        rsort($sorted);
        $this->assertSame($sorted, $numbers);
        $this->assertSame($numbers, array_values(array_unique($numbers)));
        $this->assertSame($draftVersion, $body['items'][0]['version']);
        $this->assertSame('Third', $body['items'][0]['title']);
        $last = $body['items'][count($body['items']) - 1];
        $this->assertSame(1, $last['version']);
        $this->assertSame('First', $last['title']);
        $this->assertSame([$liveVersion], $publishedVersions);
    }

    public function testViewerCannotReadVersions(): void
    {
        $this->actAs('viewer');
        $response = $this->apiGet("cms/pages/{$this->historyID}/versions");
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertStringNotContainsString('First', $response->getBody());
    }

    public function testRollbackRestoresDraftTitleAndLeavesLive(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->historyID}:rollback", ['version' => 1]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->historyID, $body['ID']);
        $this->assertSame('First', $body['Title']);
        $this->assertSame('First', $this->readRow('SiteTree', $this->historyID)['Title']);
        $this->assertSame('Second', $this->readRow('SiteTree_Live', $this->historyID)['Title']);
    }

    public static function provideRollbackBodyIsRefused(): array
    {
        return [
            'unknown version' => [
                'body' => ['version' => 999],
                'code' => 'version_not_found',
                'field' => null,
            ],
            'missing version' => [
                'body' => new stdClass(),
                'code' => 'validation_failed',
                'field' => null,
            ],
            'non-integer version' => [
                'body' => ['version' => 'abc'],
                'code' => 'validation_failed',
                'field' => null,
            ],
            'other key' => [
                'body' => ['version' => 1, 'Title' => 'Nope'],
                'code' => 'field_not_writable',
                'field' => 'Title',
            ],
        ];
    }

    #[DataProvider('provideRollbackBodyIsRefused')]
    public function testRollbackBodyIsRefused(array|object $body, string $code, ?string $field): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->historyID}:rollback", $body);
        $this->assertApiError($response, 422, $code, $field);
        $this->assertSame('Third', $this->readRow('SiteTree', $this->historyID)['Title']);
    }

    public function testRollbackThatChangesParentIsRefused(): void
    {
        $history = Page::get()->byID($this->historyID);
        $history->ParentID = $this->alphaID;
        $history->write();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->historyID}:rollback", ['version' => 1]);
        $this->assertApiError($response, 403, 'forbidden', 'ParentID');
        $row = $this->readRow('SiteTree', $this->historyID);
        $this->assertSame($this->alphaID, (int) $row['ParentID']);
        $this->assertSame('Third', $row['Title']);
    }

    public function testGroupCandidatesComeFromSettingsFormContext(): void
    {
        $editorGroupID = $this->editorGroupID();
        $this->actAs('editor');
        $response = $this->apiGet('framework/groups', ['context' => ['record' => "cms/pages/{$this->betaID}", 'relation' => 'ViewerGroups', 'variant' => 'settings']]);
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

    public function testPageParentCandidatesComeFromSettingsFormOneLevelAtATime(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('cms/pages', ['context' => ['record' => "cms/pages/{$this->alpha1ID}", 'relation' => 'Parent', 'variant' => 'settings'], 'filter' => ['ParentID' => 0]]);
        $body = $this->decode($response);
        $ids = $this->itemIDs($body);
        sort($ids);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([$this->alphaID, $this->betaID], $ids);
        $this->assertSame(2, $body['total']);
        $titles = [];
        foreach ($body['items'] as $item) {
            $keys = array_keys($item);
            sort($keys);
            $this->assertSame(['ID', 'Title'], $keys);
            $titles[$item['ID']] = $item['Title'];
        }
        $this->assertSame('Alpha', $titles[$this->alphaID]);
        $this->assertSame('Beta', $titles[$this->betaID]);
    }

    public function testContextNamingRelationTheFormLacksIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('framework/groups', ['context' => ['record' => "cms/pages/{$this->betaID}", 'relation' => 'ViewerGroups']]);
        $this->assertApiError($response, 403, 'forbidden');
    }

    public function testContextRecordTheUserCannotEditIsRefused(): void
    {
        $this->actAs('viewer');
        $response = $this->apiGet('framework/groups', ['context' => ['record' => "cms/pages/{$this->betaID}", 'relation' => 'ViewerGroups', 'variant' => 'settings']]);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertStringNotContainsString('api-editor', $response->getBody());
    }

    public function testGroupIDOutsideCandidatesIsRefusedOnSave(): void
    {
        $missing = (int) Group::get()->max('ID') + 1000;
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->betaID}?variant=settings", ['CanViewType' => 'OnlyTheseUsers', 'ViewerGroups' => [$missing]]);
        $this->assertApiError($response, 422, 'value_not_allowed', 'ViewerGroups');
        $this->assertSame('Inherit', $this->readRow('SiteTree', $this->betaID)['CanViewType']);
        $this->assertSame([], $this->readViewerGroupIDs($this->betaID));
    }

    public function testGroupIDAmongCandidatesIsSaved(): void
    {
        $groupID = $this->editorGroupID();
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->betaID}?variant=settings", ['CanViewType' => 'OnlyTheseUsers', 'ViewerGroups' => [$groupID]]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('OnlyTheseUsers', $this->readRow('SiteTree', $this->betaID)['CanViewType']);
        $this->assertSame([$groupID], $this->readViewerGroupIDs($this->betaID));
    }

    public static function provideGroupsWithoutContextIsNotFound(): array
    {
        return [
            'list' => ['path' => 'framework/groups'],
            'record' => ['path' => 'framework/groups/{group}'],
        ];
    }

    #[DataProvider('provideGroupsWithoutContextIsNotFound')]
    public function testGroupsWithoutContextIsNotFound(string $path): void
    {
        $this->actAs('editor');
        $response = $this->apiGet(str_replace('{group}', (string) $this->editorGroupID(), $path));
        $this->assertApiError($response, 404, 'not_found');
        $this->assertStringNotContainsString('api-editor', $response->getBody());
    }

    public function testApiRootLeavesGroupsOut(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertNull($body['modules']['framework']['resources']['groups'] ?? null);
        $this->assertIsArray($body['modules']['cms']['resources']['pages']);
    }

    private function editorGroupID(): int
    {
        return (int) Group::get()->filter('Title', 'api-editor')->first()->ID;
    }

    private function countLiveRows(int $id): int
    {
        return (int) DB::prepared_query('SELECT COUNT(*) FROM "SiteTree_Live" WHERE "ID" = ?', [$id])->value();
    }

    private function readViewerGroupIDs(int $id): array
    {
        $result = DB::prepared_query('SELECT "GroupID" FROM "SiteTree_ViewerGroups" WHERE "SiteTreeID" = ?', [$id]);
        $ids = [];
        foreach ($result as $row) {
            $ids[] = (int) $row['GroupID'];
        }
        return $ids;
    }

    private function readRow(string $table, int $id): array
    {
        return DB::prepared_query('SELECT * FROM "' . $table . '" WHERE "ID" = ?', [$id])->record();
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }

    private function itemIDs(array $body): array
    {
        return array_map(fn (array $item) => (int) $item['ID'], $body['items'] ?? []);
    }
}
