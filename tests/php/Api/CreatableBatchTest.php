<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\CMS\Model\RedirectorPage;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\CMS\Model\VirtualPage;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Security;

class CreatableBatchTest extends ApiTestCase
{
    private int $alphaID = 0;

    private int $alphaChildID = 0;

    private int $betaID = 0;

    private int $gammaID = 0;

    private int $mirrorID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $alpha = Page::create(['Title' => 'Alpha', 'URLSegment' => 'alpha', 'ParentID' => 0]);
        $alpha->write();
        $this->alphaID = $alpha->ID;
        $alphaChild = Page::create(['Title' => 'Alpha Child', 'URLSegment' => 'alpha-child', 'ParentID' => $alpha->ID]);
        $alphaChild->write();
        $this->alphaChildID = $alphaChild->ID;
        $beta = Page::create(['Title' => 'Beta', 'URLSegment' => 'beta', 'ParentID' => 0]);
        $beta->write();
        $this->betaID = $beta->ID;
        $gamma = Page::create(['Title' => 'Gamma', 'URLSegment' => 'gamma', 'ParentID' => 0]);
        $gamma->write();
        $this->gammaID = $gamma->ID;
        $mirror = VirtualPage::create(['Title' => 'Mirror', 'URLSegment' => 'mirror', 'ParentID' => 0]);
        $mirror->write();
        $this->mirrorID = $mirror->ID;
    }

    public function testCreateNamingBaseSiteTreeIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('cms/pages', ['ClassName' => SiteTree::class, 'Title' => 'Base Page']);
        $this->assertApiError($response, 422, 'class_not_allowed');
        $this->assertSame(0, SiteTree::get()->filter('Title', 'Base Page')->count());
    }

    public function testCreateNamingPageSucceedsAtTheRoot(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('cms/pages', ['ClassName' => 'Page', 'Title' => 'Fresh Page']);
        $body = $this->decode($response);
        $this->assertSame(201, $response->getStatusCode());
        $this->assertIsInt($body['ID']);
        $this->assertGreaterThan(0, $body['ID']);
        $this->assertStringEndsWith('/admin/api/cms/pages/' . $body['ID'], $response->getHeader('Location'));
        $row = $this->readRow('SiteTree', $body['ID']);
        $this->assertSame('Page', $row['ClassName']);
        $this->assertSame('Fresh Page', $row['Title']);
        $this->assertSame(0, (int) $row['ParentID']);
    }

    public function testNewSchemaNamingBaseSiteTreeIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('cms/pages/new/schema', ['context' => ['class' => SiteTree::class]]);
        $this->assertApiError($response, 422, 'class_not_allowed');
    }

    public function testHiddenPageTypeIsLeftOutOfTypesAndRefusedOnCreate(): void
    {
        Config::modify()->set(SiteTree::class, 'hide_pagetypes', [RedirectorPage::class]);
        $this->actAs('editor');
        $response = $this->apiGet('cms/pages/types');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $classNames = array_column($body['items'] ?? [], 'className');
        $this->assertNotContains(RedirectorPage::class, $classNames);
        $this->assertContains('Page', $classNames);
        $response = $this->apiPost('cms/pages', ['ClassName' => RedirectorPage::class, 'Title' => 'Hidden Type']);
        $this->assertApiError($response, 422, 'class_not_allowed');
        $this->assertSame(0, SiteTree::get()->filter('Title', 'Hidden Type')->count());
    }

    public function testRootTypesListsPageAndNotSiteTree(): void
    {
        $this->actAs('editor');
        $this->assertTypesItemList($this->apiGet('cms/pages/types'));
    }

    public function testTypesBelowAPageListsPageAndNotSiteTree(): void
    {
        $this->actAs('editor');
        $this->assertTypesItemList($this->apiGet("cms/pages/{$this->alphaID}/types"));
    }

    public function testTypesAtTheRootLeaveOutClassesThatCannotBeRoot(): void
    {
        Config::modify()->set(RedirectorPage::class, 'can_be_root', false);
        $this->actAs('editor');
        $rootClasses = array_column($this->decode($this->apiGet('cms/pages/types'))['items'], 'className');
        $this->assertNotContains(RedirectorPage::class, $rootClasses);
        $this->assertContains('Page', $rootClasses);
        $childClasses = array_column($this->decode($this->apiGet("cms/pages/{$this->alphaID}/types"))['items'], 'className');
        $this->assertContains(RedirectorPage::class, $childClasses);
    }

    public function testTypesBelowParentWithNoAllowedChildOrWithoutRightIsEmpty(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->mirrorID}/types");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['items' => [], 'total' => 0], $this->decode($response));
        $this->actAs('viewer');
        $response = $this->apiGet("cms/pages/{$this->alphaID}/types");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['items' => [], 'total' => 0], $this->decode($response));
    }

    public function testTypesWithoutHierarchyOrBelowMissingRecordIsNotFound(): void
    {
        $this->actAs('admin');
        $adminID = Security::getCurrentUser()->ID;
        $this->assertApiError($this->apiGet('framework/members/types'), 404, 'not_found');
        $this->assertApiError($this->apiGet("framework/members/{$adminID}/types"), 404, 'not_found');
        $this->assertApiError($this->apiGet("cms/pages/{$this->createMissingID()}/types"), 404, 'not_found');
    }

    public function testNeighbourRoutesOfTypesStillAnswer(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->alphaID}/children");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([$this->alphaChildID], $this->itemIDs($body));
        $this->assertSame(1, $body['total']);
        $response = $this->apiGet("cms/pages/{$this->alphaID}");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->alphaID, $this->decode($response)['ID']);
        $this->assertSame(200, $this->apiGet("cms/pages/{$this->alphaID}/schema")->getStatusCode());
        $response = $this->apiGet('cms/pages', ['filter' => ['ParentID' => 0]]);
        $this->assertSame(200, $response->getStatusCode());
        $ids = $this->itemIDs($this->decode($response));
        foreach ([$this->alphaID, $this->betaID, $this->gammaID] as $id) {
            $this->assertContains($id, $ids);
        }
    }

    public function testEditorBatchPublishChangesBothPages(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('cms/pages:publish', ['ids' => [$this->betaID, $this->gammaID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(['errors', 'items', 'removed'], $keys);
        $titles = [];
        foreach ($body['items'] as $item) {
            $this->assertArrayHasKey('Title', $item);
            $titles[(int) $item['ID']] = $item['Title'];
        }
        ksort($titles);
        $this->assertSame([$this->betaID => 'Beta', $this->gammaID => 'Gamma'], $titles);
        $this->assertSame([], $body['removed']);
        $this->assertSame([], $body['errors']);
        $this->assertSame(1, $this->countLiveRows($this->betaID));
        $this->assertSame(1, $this->countLiveRows($this->gammaID));
    }

    public function testViewerBatchPublishFailsEachRecordAsForbidden(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPost('cms/pages:publish', ['ids' => [$this->betaID, $this->gammaID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $body['items']);
        $this->assertSame([], $body['removed']);
        $this->assertCount(2, $body['errors']);
        $ids = [];
        foreach ($body['errors'] as $error) {
            $this->assertSame('error', $error['type']);
            $this->assertSame('forbidden', $error['code']);
            $this->assertIsString($error['value']);
            $this->assertNotSame('', $error['value']);
            $this->assertIsInt($error['id']);
            $ids[] = $error['id'];
        }
        sort($ids);
        $this->assertSame([$this->betaID, $this->gammaID], $ids);
        $this->assertSame(0, $this->countLiveRows($this->betaID));
        $this->assertSame(0, $this->countLiveRows($this->gammaID));
    }

    public function testUnknownIDInBatchIsNotFoundAndOtherRecordStillChanges(): void
    {
        $this->actAs('editor');
        $missingID = $this->createMissingID();
        $response = $this->apiPost('cms/pages:publish', ['ids' => [$this->betaID, $missingID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([$this->betaID], $this->itemIDs($body));
        $this->assertSame([], $body['removed']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame('not_found', $body['errors'][0]['code']);
        $this->assertSame('error', $body['errors'][0]['type']);
        $this->assertSame($missingID, $body['errors'][0]['id']);
        $this->assertSame(1, $this->countLiveRows($this->betaID));
    }

    public static function provideMalformedIdsAreRefused(): array
    {
        return [
            'empty' => [
                'body' => ['ids' => []],
            ],
            '101 ids' => [
                'body' => ['ids' => range(1, 101)],
            ],
            'duplicate' => [
                'body' => ['ids' => ['{beta}', '{beta}']],
            ],
            'zero' => [
                'body' => ['ids' => [0]],
            ],
            'negative' => [
                'body' => ['ids' => [-1]],
            ],
            'float' => [
                'body' => ['ids' => [1.5]],
            ],
            'not a list' => [
                'body' => ['ids' => 'abc'],
            ],
            'missing' => [
                'body' => ['other' => 1],
            ],
        ];
    }

    #[DataProvider('provideMalformedIdsAreRefused')]
    public function testMalformedIdsAreRefused(array $body): void
    {
        $this->actAs('editor');
        if (isset($body['ids']) && is_array($body['ids'])) {
            $body['ids'] = array_map(fn ($id) => $id === '{beta}' ? $this->betaID : $id, $body['ids']);
        }
        $this->assertApiError($this->apiPost('cms/pages:publish', $body), 422, 'validation_failed', 'ids');
        $this->assertSame(0, $this->countLiveRows($this->betaID));
    }

    public function testBatchWithoutTokenIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('cms/pages:publish', ['ids' => [$this->betaID, $this->gammaID]], false);
        $this->assertApiError($response, 403, 'invalid_csrf_token');
        $this->assertSame(0, $this->countLiveRows($this->betaID));
        $this->assertSame(0, $this->countLiveRows($this->gammaID));
    }

    public function testBatchNamingUndeclaredActionIsNotFound(): void
    {
        $this->actAs('editor');
        $this->assertApiError($this->apiPost('cms/pages:nope', ['ids' => [$this->betaID]]), 404, 'not_found');
        $this->assertSame(0, $this->countLiveRows($this->betaID));
    }

    private function assertTypesItemList(HTTPResponse $response): void
    {
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(['items', 'total'], $keys);
        $this->assertSame(count($body['items']), $body['total']);
        foreach ($body['items'] as $item) {
            $itemKeys = array_keys($item);
            sort($itemKeys);
            $this->assertSame(['className', 'title'], $itemKeys);
            $this->assertNotSame(SiteTree::class, $item['className']);
        }
        $this->assertContains(['className' => 'Page', 'title' => Page::singleton()->i18n_singular_name()], $body['items']);
    }

    private function createMissingID(): int
    {
        return (int) SiteTree::get()->max('ID') + 1000;
    }

    private function countLiveRows(int $id): int
    {
        return (int) DB::prepared_query('SELECT COUNT(*) FROM "SiteTree_Live" WHERE "ID" = ?', [$id])->value();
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
