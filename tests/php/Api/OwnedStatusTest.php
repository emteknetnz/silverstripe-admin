<?php

namespace SilverStripe\Admin\Tests\Api;

use BlocksPage;
use DNADesign\Elemental\Models\BaseElement;
use MyBlock;
use Page;
use SilverStripe\Admin\Api\RecordRepresenter;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\Image;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;
use SilverStripe\Versioned\RecursiveStagesService;
use SilverStripe\Versioned\Versioned;

class OwnedStatusTest extends ApiTestCase
{
    private int $pageCount = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Versioned::set_stage(Versioned::DRAFT);
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    public function testPublishedBlocksPageWithNoDraftChangesHasOwnedChangesFalse(): void
    {
        $page = $this->createPublishedBlocksPage();
        $this->resetCaches();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$page->ID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('published', $body['meta']['status']);
        $this->assertArrayHasKey('ownedChanges', $body['meta']);
        $this->assertFalse($body['meta']['ownedChanges']);
    }

    public function testBlockEditedInDraftMakesOwnedChangesTrue(): void
    {
        $page = $this->createPublishedBlocksPage();
        $block = MyBlock::get()->filter('Title', 'Block one')->first();
        $block->Title = 'Block one edited';
        $block->write();
        $this->resetCaches();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$page->ID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('published', $body['meta']['status']);
        $this->assertTrue($body['meta']['ownedChanges'] ?? null);
    }

    public function testBlockAddedInDraftMakesOwnedChangesTrue(): void
    {
        $page = $this->createPublishedBlocksPage();
        MyBlock::create(['Title' => 'Block three', 'ParentID' => $page->ElementalAreaID])->write();
        $this->resetCaches();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$page->ID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('published', $body['meta']['status']);
        $this->assertTrue($body['meta']['ownedChanges'] ?? null);
    }

    public function testPublishedBlockDeletedFromDraftOnlyMakesOwnedChangesTrue(): void
    {
        $page = $this->createPublishedBlocksPage();
        $block = MyBlock::get()->filter('Title', 'Block two')->first();
        $blockID = $block->ID;
        $block->deleteFromStage(Versioned::DRAFT);
        $this->assertNotNull(Versioned::get_by_stage(MyBlock::class, Versioned::LIVE)->byID($blockID));
        $this->assertNull(Versioned::get_by_stage(MyBlock::class, Versioned::DRAFT)->byID($blockID));
        $this->resetCaches();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$page->ID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('published', $body['meta']['status']);
        $this->assertTrue($body['meta']['ownedChanges'] ?? null);
    }

    public function testPageEditedInDraftIsModifiedWithOwnedChangesTrue(): void
    {
        $page = $this->createPublishedBlocksPage();
        $page->Title = 'Owned Status Page edited';
        $page->write();
        $this->resetCaches();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$page->ID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('modified', $body['meta']['status']);
        $this->assertTrue($body['meta']['ownedChanges'] ?? null);
    }

    public function testPublishedPlainPageWithNoBlocksHasOwnedChangesFalse(): void
    {
        $page = Page::create(['Title' => 'Plain Owned Page']);
        $page->write();
        $page->publishRecursive();
        $this->resetCaches();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$page->ID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('published', $body['meta']['status']);
        $this->assertArrayHasKey('ownedChanges', $body['meta']);
        $this->assertFalse($body['meta']['ownedChanges']);
    }

    public function testGroupRecordHasNoOwnedChangesKey(): void
    {
        $list = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($list as $i => $entry) {
            if (($entry['class'] ?? null) === Group::class) {
                $list[$i] = ['class' => Group::class, 'module' => 'framework', 'name' => 'groups', 'permission' => 'CMS_ACCESS_SecurityAdmin'];
            }
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $list);
        $group = Group::create(['Title' => 'Owned Status Group']);
        $group->write();
        $this->actAs('admin');
        $single = $this->apiGet("framework/groups/{$group->ID}");
        $singleBody = $this->decode($single);
        $listed = $this->apiGet('framework/groups', ['filter' => ['ID' => $group->ID]]);
        $listBody = $this->decode($listed);
        $this->assertSame(200, $single->getStatusCode());
        $this->assertSame(200, $listed->getStatusCode());
        $this->assertSame(Group::class, $singleBody['meta']['className']);
        $this->assertArrayNotHasKey('ownedChanges', $singleBody['meta']);
        $this->assertArrayNotHasKey('ownedChanges', $listBody['items'][0]['meta']);
    }

    public function testOwnedChangesConfigFalseLeavesKeyOut(): void
    {
        $page = $this->createPublishedBlocksPage();
        $block = MyBlock::get()->filter('Title', 'Block one')->first();
        $block->Title = 'Block one edited';
        $block->write();
        $this->assertTrue(Config::inst()->get(RecordRepresenter::class, 'owned_changes'));
        Config::modify()->set(RecordRepresenter::class, 'owned_changes', false);
        $this->resetCaches();
        $this->actAs('admin');
        $single = $this->apiGet("cms/pages/{$page->ID}");
        $singleBody = $this->decode($single);
        $listed = $this->apiGet('cms/pages', ['filter' => ['ID' => $page->ID]]);
        $listBody = $this->decode($listed);
        $this->assertSame(200, $single->getStatusCode());
        $this->assertSame(200, $listed->getStatusCode());
        $this->assertSame('published', $singleBody['meta']['status']);
        $this->assertArrayNotHasKey('ownedChanges', $singleBody['meta']);
        $this->assertArrayNotHasKey('ownedChanges', $listBody['items'][0]['meta']);
    }

    public function testListItemAndSingleReadAgree(): void
    {
        $unchanged = $this->createPublishedBlocksPage();
        $changed = $this->createPublishedBlocksPage();
        $block = MyBlock::get()->filter(['Title' => 'Block one', 'ParentID' => $changed->ElementalAreaID])->first();
        $block->Title = 'Block one edited';
        $block->write();
        $this->resetCaches();
        $this->actAs('admin');
        $listBody = $this->decode($this->apiGet('cms/pages', ['limit' => 100]));
        $items = [];
        foreach ($listBody['items'] as $item) {
            $items[$item['ID']] = $item;
        }
        $this->assertFalse($items[$unchanged->ID]['meta']['ownedChanges'] ?? null);
        $this->assertTrue($items[$changed->ID]['meta']['ownedChanges'] ?? null);
        foreach ([$unchanged, $changed] as $page) {
            $single = $this->decode($this->apiGet("cms/pages/{$page->ID}"));
            $this->assertSame($items[$page->ID]['meta']['ownedChanges'] ?? null, $single['meta']['ownedChanges'] ?? null);
            $this->assertSame('published', $items[$page->ID]['meta']['status']);
            $this->assertSame($items[$page->ID]['meta']['status'], $single['meta']['status']);
        }
    }

    public function testLinkedImageEditedInDraftMakesOwnedChangesTrue(): void
    {
        TestAssetStore::activate('OwnedStatusTest');
        $image = Image::create();
        $image->Title = 'Linked image';
        $image->setFromLocalFile(BASE_PATH . '/vendor/silverstripe/assets/tests/php/ImageTest/test-image.png', 'owned/linked.png');
        $image->write();
        $page = Page::create(['Title' => 'Image Page', 'Content' => '<p>[image src="/assets/owned/linked.png" id="' . $image->ID . '"]</p>']);
        $page->write();
        $page->publishRecursive();
        $this->assertSame([$image->ID], array_map('intval', $page->FileTracking()->column('ID')));
        $this->assertTrue($image->isPublished());
        $image = Image::get()->byID($image->ID);
        $image->Title = 'Linked image edited';
        $image->write();
        $this->resetCaches();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$page->ID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('published', $body['meta']['status']);
        $this->assertTrue($body['meta']['ownedChanges'] ?? null);
    }

    public function testOwnedChangeDoesNotChangeConcurrencyToken(): void
    {
        $page = $this->createPublishedBlocksPage();
        $this->resetCaches();
        $this->actAs('admin');
        $first = $this->apiGet("cms/pages/{$page->ID}");
        $tokenBefore = $first->getHeader('ETag');
        $block = MyBlock::get()->filter('Title', 'Block one')->first();
        $block->Title = 'Block one edited';
        $block->write();
        $this->resetCaches();
        $second = $this->apiGet("cms/pages/{$page->ID}");
        $secondBody = $this->decode($second);
        $this->assertNotEmpty($tokenBefore);
        $this->assertSame($tokenBefore, $second->getHeader('ETag'));
        $this->assertSame($second->getHeader('ETag'), $secondBody['meta']['etag']);
    }

    public function testQueryCounterCountsQueriesBetweenStartAndStopOnTheSameConnection(): void
    {
        Page::create(['Title' => 'Uncommitted Page'])->write();
        $connector = DB::get_conn()->getConnector();
        $counter = new QueryCounter();
        $counter->start();
        $count = DB::prepared_query('SELECT COUNT(*) FROM "SiteTree" WHERE "Title" = ?', ['Uncommitted Page'])->value();
        DB::query('SELECT 1');
        $counter->stop();
        DB::query('SELECT 2');
        $this->assertSame(1, (int) $count);
        $this->assertSame(2, $counter->getCount());
        $this->assertSame([], $counter->getWrites());
        $this->assertSame($connector, DB::get_conn()->getConnector());
    }

    public function testQueryCounterRecordsWritesAndSkipsTransactionStatements(): void
    {
        $page = Page::create(['Title' => 'Write Count Page']);
        $page->write();
        $counter = new QueryCounter();
        $counter->start();
        DB::get_conn()->transactionStart();
        DB::prepared_query('UPDATE "SiteTree" SET "Title" = ? WHERE "ID" = ?', ['Write Counted', $page->ID]);
        DB::get_conn()->transactionEnd();
        $counter->stop();
        $writes = $counter->getWrites();
        $this->assertCount(1, $writes);
        $this->assertStringContainsString('UPDATE "SiteTree"', $writes[0]);
        $this->assertSame(1, $counter->getCount());
        foreach ($writes as $sql) {
            $this->assertDoesNotMatchRegularExpression('/^\s*(START TRANSACTION|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE SAVEPOINT)/i', $sql);
        }
        $title = DB::prepared_query('SELECT "Title" FROM "SiteTree" WHERE "ID" = ?', [$page->ID])->value();
        $this->assertSame('Write Counted', $title);
    }

    public function testListCostWithAndWithoutRollUp(): void
    {
        if (!getenv('POC_TIMING')) {
            $this->markTestSkipped('Measurement only: set POC_TIMING=1, see research/runs/edge-shapes/08-owned-status.md');
        }
        for ($i = 0; $i < 50; $i++) {
            $this->createPublishedBlocksPage(['B1', 'B2', 'B3', 'B4', 'B5']);
        }
        $runs = [
            'a roll-up off' => [false, false],
            'b roll-up on' => [true, false],
            'c roll-up on, version cache pre-filled' => [true, true],
        ];
        $this->actAs('admin');
        foreach ($runs as $label => [$enabled, $prefill]) {
            $this->resetCaches();
            Config::modify()->set(RecordRepresenter::class, 'owned_changes', $enabled);
            if ($prefill) {
                foreach ([SiteTree::class, BaseElement::class] as $class) {
                    foreach ([Versioned::DRAFT, Versioned::LIVE] as $stage) {
                        Versioned::prepopulate_versionnumber_cache($class, $stage);
                    }
                }
            }
            $counter = new QueryCounter();
            $start = hrtime(true);
            $counter->start();
            $response = $this->apiGet('cms/pages', ['limit' => 50]);
            $counter->stop();
            $milliseconds = (hrtime(true) - $start) / 1e6;
            $body = $this->decode($response);
            $this->assertSame(200, $response->getStatusCode());
            $this->assertCount(50, $body['items']);
            if ($enabled) {
                foreach ($body['items'] as $item) {
                    $this->assertFalse($item['meta']['ownedChanges'] ?? null);
                }
            }
            fwrite(STDERR, sprintf("\n[%s] queries=%d ms=%.1f\n", $label, $counter->getCount(), $milliseconds));
        }
    }

    private function createPublishedBlocksPage(array $blockTitles = ['Block one', 'Block two']): BlocksPage
    {
        $this->pageCount++;
        $page = BlocksPage::create(['Title' => 'Owned Status Page', 'URLSegment' => "owned-status-page-{$this->pageCount}"]);
        $page->write();
        $this->assertGreaterThan(0, $page->ElementalAreaID);
        foreach ($blockTitles as $title) {
            MyBlock::create(['Title' => $title, 'ParentID' => $page->ElementalAreaID])->write();
        }
        $page->publishRecursive();
        return $page;
    }

    private function resetCaches(): void
    {
        Versioned::reset();
        RecursiveStagesService::reset();
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
