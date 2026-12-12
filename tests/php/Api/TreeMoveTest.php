<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;
use SilverStripe\Versioned\Versioned;

class TreeMoveTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Versioned::set_stage(Versioned::DRAFT);
    }

    public function testAfterSiblingPutsPageDirectlyAfterItFromAnotherParent(): void
    {
        $f = $this->createFixture();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost("cms/pages/{$f['Q1']}:move", ['ParentID' => $f['P'], 'After' => $f['C'][2]]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($f['Q1'], $this->decode($response)['ID']);
        $this->assertSame([$f['C'][1], $f['C'][2], $f['Q1'], $f['C'][3], $f['C'][4], $f['C'][5]], $this->childrenOrder($f['P']));
        $this->assertSame([$f['Q2']], $this->childrenOrder($f['Q']));
        $this->assertSame($f['P'], (int) DB::prepared_query('SELECT "ParentID" FROM "SiteTree" WHERE "ID" = ?', [$f['Q1']])->value());
    }

    public function testAfterZeroPutsPageFirst(): void
    {
        $f = $this->createFixture();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost("cms/pages/{$f['C'][4]}:move", ['ParentID' => $f['P'], 'After' => 0]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([$f['C'][4], $f['C'][1], $f['C'][2], $f['C'][3], $f['C'][5]], $this->childrenOrder($f['P']));
        $moved = Page::get()->byID($f['C'][4]);
        $moved->Title = 'C4 renamed';
        $moved->write();
        $this->assertSame([$f['C'][4], $f['C'][1], $f['C'][2], $f['C'][3], $f['C'][5]], $this->childrenOrder($f['P']));
    }

    public static function provideAfterKeepsOrderOfHiddenSiblings(): array
    {
        return [
            'admin' => ['role' => 'admin'],
            'editor' => ['role' => 'editor'],
        ];
    }

    #[DataProvider('provideAfterKeepsOrderOfHiddenSiblings')]
    public function testAfterKeepsOrderOfHiddenSiblings(string $role): void
    {
        $parent = $this->createPage('Parent P');
        $ids = [];
        for ($sort = 1; $sort <= 6; $sort++) {
            $ids[$sort] = $this->createPage("Child $sort", $parent->ID, $sort, in_array($sort, [2, 5]))->ID;
        }
        $this->actAs($role);
        $this->activateSudoMode();
        $response = $this->apiPost("cms/pages/{$ids[6]}:move", ['ParentID' => $parent->ID, 'After' => $ids[1]]);
        $this->assertSame(200, $response->getStatusCode());
        $this->actAs('admin');
        $this->assertSame([$ids[1], $ids[6], $ids[2], $ids[3], $ids[4], $ids[5]], $this->childrenOrder($parent->ID));
    }

    public function testAfterWithSortIsRefused(): void
    {
        $f = $this->createFixture();
        $this->actAs('admin');
        $this->activateSudoMode();
        $before = $this->readSnapshot($f);
        $response = $this->apiPost("cms/pages/{$f['C'][5]}:move", ['ParentID' => $f['P'], 'After' => $f['C'][1], 'Sort' => 1]);
        $this->assertApiError($response, 422, 'validation_failed', 'After');
        $this->assertSame($before, $this->readSnapshot($f));
    }

    public static function provideAfterNotAChildIsRefused(): array
    {
        return [
            'child of another parent' => ['after' => 'Q1'],
            'the page itself' => ['after' => 'C3'],
            'missing ID' => ['after' => 'missing'],
            'not a whole number' => ['after' => 'first'],
        ];
    }

    #[DataProvider('provideAfterNotAChildIsRefused')]
    public function testAfterNotAChildIsRefused(string $after): void
    {
        $f = $this->createFixture();
        $this->actAs('admin');
        $this->activateSudoMode();
        $before = $this->readSnapshot($f);
        $missingID = $this->createMissingID();
        $value = match ($after) {
            'Q1' => $f['Q1'],
            'C3' => $f['C'][3],
            'missing' => $missingID,
            default => $after,
        };
        $reference = $this->apiPost("cms/pages/{$f['C'][3]}:move", ['ParentID' => $f['P'], 'After' => $missingID]);
        $response = $this->apiPost("cms/pages/{$f['C'][3]}:move", ['ParentID' => $f['P'], 'After' => $value]);
        $this->assertApiError($response, 422, 'validation_failed', 'After');
        $message = $this->decode($response)['errors'][0]['value'] ?? '';
        $this->assertNotSame('', $message);
        $this->assertSame($this->decode($reference)['errors'][0]['value'] ?? '', $message);
        $this->assertSame($before, $this->readSnapshot($f));
    }

    public function testEditorAfterSiblingItCannotViewIsSameErrorAsMissing(): void
    {
        $f = $this->createFixture(2);
        $this->actAs('editor');
        $this->activateSudoMode();
        $before = $this->readSnapshot($f);
        $hidden = $this->apiPost("cms/pages/{$f['C'][5]}:move", ['ParentID' => $f['P'], 'After' => $f['C'][2]]);
        $this->assertApiError($hidden, 422, 'validation_failed', 'After');
        $missing = $this->apiPost("cms/pages/{$f['C'][5]}:move", ['ParentID' => $f['P'], 'After' => $this->createMissingID()]);
        $this->assertApiError($missing, 422, 'validation_failed', 'After');
        $hiddenMessage = $this->decode($hidden)['errors'][0]['value'] ?? '';
        $this->assertNotSame('', $hiddenMessage);
        $this->assertSame($hiddenMessage, $this->decode($missing)['errors'][0]['value'] ?? '');
        $this->assertSame($before, $this->readSnapshot($f));
        $allowed = $this->apiPost("cms/pages/{$f['C'][5]}:move", ['ParentID' => $f['P'], 'After' => $f['C'][1]]);
        $this->assertSame(200, $allowed->getStatusCode());
    }

    public function testAfterQueryCountDoesNotGrowWithSiblings(): void
    {
        $small = $this->createPage('Small');
        $smallIDs = [];
        for ($sort = 1; $sort <= 30; $sort++) {
            $smallIDs[$sort] = $this->createPage("Small child $sort", $small->ID, $sort)->ID;
        }
        $large = $this->createPage('Large');
        $largeIDs = [];
        for ($sort = 1; $sort <= 300; $sort++) {
            $largeIDs[$sort] = $this->createPage("Large child $sort", $large->ID, $sort)->ID;
        }
        $this->actAs('admin');
        $this->activateSudoMode();
        $warm = $this->apiPost("cms/pages/{$smallIDs[29]}:move", ['ParentID' => $small->ID, 'After' => $smallIDs[1]]);
        $this->assertSame(200, $warm->getStatusCode());
        $warmLarge = $this->apiPost("cms/pages/{$largeIDs[299]}:move", ['ParentID' => $large->ID, 'After' => $largeIDs[1]]);
        $this->assertSame(200, $warmLarge->getStatusCode());
        $token = $this->decode($this->apiGet(''))['securityID'];
        $counter = new QueryCounter();
        $counter->start();
        $response30 = $this->apiPost("cms/pages/{$smallIDs[30]}:move", ['ParentID' => $small->ID, 'After' => $smallIDs[1]], false, ['X-SecurityID' => $token]);
        $counter->stop();
        $count30 = $counter->getCount();
        $counter = new QueryCounter();
        $counter->start();
        $response300 = $this->apiPost("cms/pages/{$largeIDs[300]}:move", ['ParentID' => $large->ID, 'After' => $largeIDs[1]], false, ['X-SecurityID' => $token]);
        $counter->stop();
        $this->assertSame(200, $response30->getStatusCode());
        $this->assertSame(200, $response300->getStatusCode());
        $this->assertLessThanOrEqual($count30 + 2, $counter->getCount());
    }

    public function testAfterMoveLeavesLiveStageAsItWas(): void
    {
        $f = $this->createFixture();
        Page::get()->byID($f['P'])->publishRecursive();
        foreach ($f['C'] as $id) {
            Page::get()->byID($id)->publishRecursive();
        }
        $liveSql = 'SELECT "ID", "ParentID", "Sort" FROM "SiteTree_Live" WHERE "ParentID" = ? ORDER BY "ID"';
        $before = iterator_to_array(DB::prepared_query($liveSql, [$f['P']]), false);
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost("cms/pages/{$f['C'][5]}:move", ['ParentID' => $f['P'], 'After' => 0]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($f['C'][5], $this->childrenOrder($f['P'])[0]);
        $this->assertSame($before, iterator_to_array(DB::prepared_query($liveSql, [$f['P']]), false));
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode($response->getBody(), true);
    }

    private function createMissingID(): int
    {
        return (int) DB::query('SELECT MAX("ID") FROM "SiteTree"')->value() + 1000;
    }

    /** @return int[] */
    private function childrenOrder(int $parentID): array
    {
        $response = $this->apiGet("cms/pages/$parentID/children", ['limit' => 100]);
        return array_column($this->decode($response)['items'], 'ID');
    }

    private function readSnapshot(array $fixture): array
    {
        return iterator_to_array(DB::prepared_query('SELECT "ID", "ParentID", "Sort" FROM "SiteTree" WHERE "ParentID" IN (?, ?) ORDER BY "ID"', [$fixture['P'], $fixture['Q']]), false);
    }

    /** @return array{P: int, Q: int, C: array<int, int>, Q1: int, Q2: int} */
    private function createFixture(int $hiddenSort = 0): array
    {
        $parent = $this->createPage('Parent P');
        $children = [];
        for ($sort = 1; $sort <= 5; $sort++) {
            $children[$sort] = $this->createPage("C$sort", $parent->ID, $sort, $sort === $hiddenSort)->ID;
        }
        $other = $this->createPage('Parent Q');
        $q1 = $this->createPage('Q1', $other->ID, 1)->ID;
        $q2 = $this->createPage('Q2', $other->ID, 2)->ID;
        return ['P' => $parent->ID, 'Q' => $other->ID, 'C' => $children, 'Q1' => $q1, 'Q2' => $q2];
    }

    private function findGroup(string $code): Group
    {
        return Group::get()->find('Code', $code);
    }

    private function createPage(string $title, int $parentID = 0, int $sort = 1, bool $isHidden = false): Page
    {
        $page = Page::create(['Title' => $title, 'ParentID' => $parentID, 'Sort' => $sort, 'CanViewType' => 'Inherit']);
        if ($isHidden) {
            $page->CanViewType = 'OnlyTheseUsers';
        }
        $page->write();
        if ($isHidden) {
            $page->ViewerGroups()->add($this->findGroup('api-admin'));
        }
        return $page;
    }
}
