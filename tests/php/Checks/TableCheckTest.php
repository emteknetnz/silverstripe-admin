<?php

namespace SilverStripe\Admin\Tests\Checks;

use PHPUnit\Framework\AssertionFailedError;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DB;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;
use SilverStripe\Versioned\Versioned;

class TableCheckTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(TableCheckTest::class);
        $this->excludeTestOnlySubclasses();
        Director::config()->set('rules', [
            'table-check-test' => TableCheckTestController::class,
        ] + Director::config()->get('rules'));
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    /**
     * A folder that is on both stages, since the files API copies a write to a folder to the live stage
     */
    private function createFolder(): Folder
    {
        $folder = Folder::find_or_make('table-check');
        $folder->publishSingle();
        return $folder;
    }

    /**
     * A file that is on the draft stage only
     */
    private function createFile(): File
    {
        $file = File::create(['ParentID' => $this->createFolder()->ID, 'Title' => 'Table check file']);
        $file->setFromString('Table check notes', 'table-check/table-check.txt');
        $file->write();
        return $file;
    }

    private function stageRecord(File $file, string $stage): ?File
    {
        return Versioned::get_by_stage(File::class, $stage)->byID($file->ID);
    }

    private function write(string $method, string $url, ?array $body = null, bool $writesLive = false): void
    {
        $this->actAs('administrator');
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
        $response = $this->apiRequest($method, $url, 'record', $body, ['X-SecurityID' => 'jig-token'], writesLive: $writesLive);
        $this->assertContains($response->getStatusCode(), [200, 204]);
    }

    public function testPatchOfDraftPassesTableCheck(): void
    {
        $file = $this->createFile();
        $this->write('PATCH', "admin/api/assets/files/{$file->ID}", ['Title' => 'Draft title']);
        $this->assertSame('Draft title', $this->stageRecord($file, Versioned::DRAFT)->Title);
        $this->assertNull($this->stageRecord($file, Versioned::LIVE));
    }

    public function testDeclaredLiveWritePassesTableCheck(): void
    {
        $folder = $this->createFolder();
        $this->write('PATCH', "admin/api/assets/files/{$folder->ID}", ['Title' => 'Declared'], writesLive: true);
        $this->assertSame('Declared', $this->stageRecord($folder, Versioned::LIVE)->Title);
    }

    public function testUndeclaredLiveWriteFailsTableCheck(): void
    {
        $folder = $this->createFolder();
        $url = "admin/api/assets/files/{$folder->ID}";
        try {
            $this->write('PATCH', $url, ['Title' => 'Undeclared']);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString("PATCH $url changed File_Live without declaring that it writes the live stage", $e->getMessage());
            return;
        }
        $this->fail('The undeclared live write did not fail.');
    }

    public function testDeclarationWithoutLiveChangeIsNotFailure(): void
    {
        $file = $this->createFile();
        $this->write('PATCH', "admin/api/assets/files/{$file->ID}", ['Title' => 'Declared'], writesLive: true);
        $this->assertSame('Declared', $this->stageRecord($file, Versioned::DRAFT)->Title);
    }

    public function testGetIsNeverChecked(): void
    {
        $folder = Folder::find_or_make('table-check');
        $response = $this->apiGet('table-check-test?id=' . $folder->ID, 'plain-list');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('written-by-a-get', $this->stageRecord($folder, Versioned::LIVE)->Title);
    }

    public function testNoContentWriteIsStillChecked(): void
    {
        // The real entry takes no DELETE, and this test needs a 204 write that changes a live table
        $entries = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($entries as $index => $entry) {
            if ($entry['class'] === File::class) {
                $entries[$index]['deletable'] = true;
            }
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $entries);
        $folder = $this->createFolder();
        $url = "admin/api/assets/files/{$folder->ID}";
        try {
            $this->write('DELETE', $url);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString("DELETE $url changed File_Live without declaring that it writes the live stage", $e->getMessage());
            return;
        }
        $this->fail('The undeclared 204 write did not fail.');
    }

    public function testTableCheckBreakTurnsCheckOff(): void
    {
        $original = getenv('SS_JIG_SABOTAGE');
        putenv('SS_JIG_SABOTAGE=table-check');
        try {
            $folder = $this->createFolder();
            $this->write('PATCH', "admin/api/assets/files/{$folder->ID}", ['Title' => 'Undeclared']);
            $this->assertSame('Undeclared', $this->stageRecord($folder, Versioned::LIVE)->Title);
        } finally {
            putenv($original === false ? 'SS_JIG_SABOTAGE' : 'SS_JIG_SABOTAGE=' . $original);
        }
    }

    public function testLiveTablesListsOnlyLiveTables(): void
    {
        $tables = TableChecksums::liveTables();
        $this->assertContains('File_Live', $tables);
        $this->assertNotContains('File', $tables);
        $this->assertNotContains('File_Versions', $tables);
        foreach ($tables as $table) {
            $this->assertTrue(str_ends_with($table, '_Live'));
        }
    }

    public function testAllTablesListsDraftLiveAndVersionsTables(): void
    {
        $tables = TableChecksums::allTables();
        $this->assertContains('File', $tables);
        $this->assertContains('File_Live', $tables);
        $this->assertContains('File_Versions', $tables);
        $this->assertSame([], array_diff(TableChecksums::liveTables(), $tables));
    }

    public function testOfChangesOnlyWhenRowsChange(): void
    {
        $folder = $this->createFolder();
        $tables = ['File', 'File_Live'];
        $first = TableChecksums::of($tables);
        $second = TableChecksums::of($tables);
        DB::prepared_query('UPDATE "File" SET "Title" = ? WHERE "ID" = ?', ['Raw change', $folder->ID]);
        $third = TableChecksums::of($tables);
        $this->assertSame($tables, array_keys($first));
        $this->assertContainsOnly('int', $first);
        $this->assertSame($first, $second);
        $this->assertNotSame($first['File'], $third['File']);
        $this->assertSame($first['File_Live'], $third['File_Live']);
    }

    public function testOfIgnoresNamedColumns(): void
    {
        $folder = $this->createFolder();
        $ignore = ['LastEdited', 'Version', 'Title'];
        $before = TableChecksums::of(['File'], $ignore);
        DB::prepared_query('UPDATE "File" SET "Title" = ? WHERE "ID" = ?', ['Raw change', $folder->ID]);
        $after = TableChecksums::of(['File'], $ignore);
        DB::prepared_query('UPDATE "File" SET "Name" = ? WHERE "ID" = ?', ['raw-change', $folder->ID]);
        $last = TableChecksums::of(['File'], $ignore);
        $this->assertSame($before, $after);
        $this->assertNotSame($before, $last);
    }
}
