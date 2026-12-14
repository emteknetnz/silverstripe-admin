<?php

namespace SilverStripe\Admin\Tests\Checks;

use PHPUnit\Framework\AssertionFailedError;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\ORM\DB;
use SilverStripe\Versioned\Versioned;

class TableCheckTest extends ApiTestCase
{
    protected static $fixture_file = 'JigCheckControllerTest.yml';

    protected static $extra_dataobjects = [JigCheckRecord::class];

    protected function setUp(): void
    {
        parent::setUp();
        Director::config()->set('rules', [
            'jig-check' => JigCheckController::class,
            'table-check-test' => TableCheckTestController::class,
        ]);
    }

    private function firstID(): int
    {
        return $this->idFromFixture(JigCheckRecord::class, 'first');
    }

    private function stageRecord(string $stage): ?JigCheckRecord
    {
        return Versioned::get_by_stage(JigCheckRecord::class, $stage)->byID($this->firstID());
    }

    public function testPatchOfDraftPassesTableCheck(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch('jig-check/records/' . $this->firstID(), 'test:jig-check-record', ['title' => 'Draft title']);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Draft title', $this->stageRecord(Versioned::DRAFT)->Title);
        $this->assertNull($this->stageRecord(Versioned::LIVE));
    }

    public function testDeclaredPublishPassesTableCheck(): void
    {
        $this->actAs('administrator');
        $response = $this->apiPost('jig-check/records/' . $this->firstID() . '/publish', 'test:jig-check-record', writesLive: true);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('First record', $this->stageRecord(Versioned::LIVE)->Title);
    }

    public function testUndeclaredPublishFailsTableCheck(): void
    {
        $this->actAs('administrator');
        $url = 'jig-check/records/' . $this->firstID() . '/publish';
        try {
            $this->apiPost($url, 'test:jig-check-record');
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString("POST $url changed JigCheckRecord_Live without declaring that it writes the live stage", $e->getMessage());
            return;
        }
        $this->fail('The undeclared publish did not fail.');
    }

    public function testDeclarationWithoutLiveChangeIsNotFailure(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch('jig-check/records/' . $this->firstID(), 'test:jig-check-record', ['title' => 'Declared'], writesLive: true);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Declared', $this->stageRecord(Versioned::DRAFT)->Title);
    }

    public function testGetIsNeverChecked(): void
    {
        $response = $this->apiGet('table-check-test?id=' . $this->firstID(), 'test:jig-check-record');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertNotNull($this->stageRecord(Versioned::LIVE));
    }

    public function testNoContentWriteIsStillChecked(): void
    {
        $url = 'table-check-test?id=' . $this->firstID() . '&status=204';
        try {
            $this->apiDelete($url, 'error');
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString("DELETE $url changed JigCheckRecord_Live without declaring that it writes the live stage", $e->getMessage());
            return;
        }
        $this->fail('The undeclared 204 write did not fail.');
    }

    public function testTableCheckBreakTurnsCheckOff(): void
    {
        $original = getenv('SS_JIG_SABOTAGE');
        putenv('SS_JIG_SABOTAGE=table-check');
        try {
            $this->actAs('administrator');
            $response = $this->apiPost('jig-check/records/' . $this->firstID() . '/publish', 'test:jig-check-record');
            $this->assertSame(200, $response->getStatusCode());
            $this->assertNotNull($this->stageRecord(Versioned::LIVE));
        } finally {
            putenv($original === false ? 'SS_JIG_SABOTAGE' : 'SS_JIG_SABOTAGE=' . $original);
        }
    }

    public function testLiveTablesListsOnlyLiveTables(): void
    {
        $tables = TableChecksums::liveTables();
        $this->assertContains('JigCheckRecord_Live', $tables);
        $this->assertNotContains('JigCheckRecord', $tables);
        $this->assertNotContains('JigCheckRecord_Versions', $tables);
        foreach ($tables as $table) {
            $this->assertTrue(str_ends_with($table, '_Live'));
        }
    }

    public function testAllTablesListsDraftLiveAndVersionsTables(): void
    {
        $tables = TableChecksums::allTables();
        $this->assertContains('JigCheckRecord', $tables);
        $this->assertContains('JigCheckRecord_Live', $tables);
        $this->assertContains('JigCheckRecord_Versions', $tables);
        $this->assertSame([], array_diff(TableChecksums::liveTables(), $tables));
    }

    public function testOfChangesOnlyWhenRowsChange(): void
    {
        $tables = ['JigCheckRecord', 'JigCheckRecord_Live'];
        $first = TableChecksums::of($tables);
        $second = TableChecksums::of($tables);
        DB::prepared_query('UPDATE "JigCheckRecord" SET "Title" = ? WHERE "ID" = ?', ['Raw change', $this->firstID()]);
        $third = TableChecksums::of($tables);
        $this->assertSame($tables, array_keys($first));
        $this->assertContainsOnly('int', $first);
        $this->assertSame($first, $second);
        $this->assertNotSame($first['JigCheckRecord'], $third['JigCheckRecord']);
        $this->assertSame($first['JigCheckRecord_Live'], $third['JigCheckRecord_Live']);
    }

    public function testOfIgnoresNamedColumns(): void
    {
        $ignore = ['LastEdited', 'Version', 'Title'];
        $before = TableChecksums::of(['JigCheckRecord'], $ignore);
        DB::prepared_query('UPDATE "JigCheckRecord" SET "Title" = ? WHERE "ID" = ?', ['Raw change', $this->firstID()]);
        $after = TableChecksums::of(['JigCheckRecord'], $ignore);
        DB::prepared_query('UPDATE "JigCheckRecord" SET "Content" = ? WHERE "ID" = ?', ['Raw content', $this->firstID()]);
        $last = TableChecksums::of(['JigCheckRecord'], $ignore);
        $this->assertSame($before, $after);
        $this->assertNotSame($before, $last);
    }
}
