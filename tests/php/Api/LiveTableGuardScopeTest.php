<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\AssertionFailedError;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\LiveTableGuardScopeTest\ScopeChildRecord;
use SilverStripe\Admin\Tests\Api\LiveTableGuardScopeTest\ScopeRecord;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteDeclared;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteFile;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteLabel;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteNote;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteOther;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteRecord;
use SilverStripe\Admin\Tests\Api\WriteTest\WriteTag;
use SilverStripe\Admin\Tests\Checks\TableChecksums;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\CMS\Model\RedirectorPage;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DB;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;
use SilverStripe\Versioned\Versioned;

class LiveTableGuardScopeTest extends PageApiTestCase
{
    private const RECORDS = 'admin/api/live-scope-test/records';

    private const RECORD_LIVE = 'LiveTableGuardScopeTest_Record_Live';

    private const CHILD_LIVE = 'LiveTableGuardScopeTest_Child_Live';

    protected static $extra_dataobjects = [
        ScopeRecord::class,
        ScopeChildRecord::class,
        WriteRecord::class,
        WriteDeclared::class,
        WriteOther::class,
        WriteTag::class,
        WriteLabel::class,
        WriteFile::class,
        WriteNote::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $module = 'live-scope-test';
        Config::modify()->set(ResourceRegistry::class, 'served_classes', array_merge(
            Config::inst()->get(ResourceRegistry::class, 'served_classes'),
            [
                ['class' => ScopeRecord::class, 'module' => $module, 'name' => 'records'],
                [
                    'class' => WriteRecord::class,
                    'module' => $module,
                    'name' => 'writes',
                    'variants' => ['settings' => ['method' => 'getSettingsFields', 'read_only' => []]],
                ],
                ['class' => WriteDeclared::class, 'module' => $module, 'name' => 'declared'],
            ]
        ));
    }

    private function createPublishedRecord(string $title): ScopeRecord
    {
        $record = ScopeRecord::create(['Title' => $title]);
        $record->write();
        $record->publishSingle();
        return $record;
    }

    private function recordUrl(ScopeRecord $record): string
    {
        return LiveTableGuardScopeTest::RECORDS . '/' . $record->ID;
    }

    private function draftRecord(int|string $id): ?ScopeRecord
    {
        return Versioned::get_by_stage(ScopeRecord::class, Versioned::DRAFT)->byID($id);
    }

    private function liveRecord(int|string $id): ?ScopeRecord
    {
        return Versioned::get_by_stage(ScopeRecord::class, Versioned::LIVE)->byID($id);
    }

    private function countLiveRows(): int
    {
        return (int) DB::query('SELECT COUNT(*) FROM "' . LiveTableGuardScopeTest::RECORD_LIVE . '"')->value();
    }

    private function readRowsSent(): int
    {
        foreach (DB::query("SHOW SESSION STATUS LIKE 'Rows_sent'") as $row) {
            return (int) $row['Value'];
        }
        $this->fail('The server gave no Rows_sent status.');
    }

    private function readFormNames(HTTPResponse $response): array
    {
        $id = $response->getHeader('X-Request-Id');
        foreach (Probe::collected() as $line) {
            if ($line['type'] === 'request' && ($line['rid'] ?? null) === $id) {
                return $line['notes']['forms'];
            }
        }
        $this->fail("No request line in the probe for request $id");
    }

    public static function provideDraftWriteThatChangesItsOwnRowOrTheRowCountIsRefused(): array
    {
        return [
            'own row' => [
                'title' => 'Change own row',
                'table' => LiveTableGuardScopeTest::RECORD_LIVE,
            ],
            'own child row' => [
                'title' => 'Change own child row',
                'table' => LiveTableGuardScopeTest::CHILD_LIVE,
            ],
            'own child row to an equal number' => [
                'title' => 'Change own child row to an equal number',
                'table' => LiveTableGuardScopeTest::CHILD_LIVE,
            ],
            'added row' => [
                'title' => 'Add row',
                'table' => LiveTableGuardScopeTest::RECORD_LIVE,
            ],
            'removed own row' => [
                'title' => 'Remove own row',
                'table' => LiveTableGuardScopeTest::RECORD_LIVE,
            ],
            'removed other row' => [
                'title' => 'Remove other row',
                'table' => LiveTableGuardScopeTest::RECORD_LIVE,
            ],
        ];
    }

    #[DataProvider('provideDraftWriteThatChangesItsOwnRowOrTheRowCountIsRefused')]
    public function testDraftWriteThatChangesItsOwnRowOrTheRowCountIsRefused(string $title, string $table): void
    {
        $record = ScopeChildRecord::create(['Title' => 'Published', 'Note' => '10']);
        $record->write();
        $record->publishSingle();
        $this->createPublishedRecord('Other');
        $tables = [LiveTableGuardScopeTest::RECORD_LIVE, LiveTableGuardScopeTest::CHILD_LIVE];
        $before = TableChecksums::of($tables);
        $depth = DB::get_conn()->transactionDepth();
        $this->expectProbeLog('error', "/$table/");
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => $title]);
        $this->assertSingleError(500, 'server_error', $response);
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
        $this->assertSame('Published', $this->draftRecord($record->ID)->Title);
        $this->assertSame($before, TableChecksums::of($tables));
    }

    public function testDraftWriteThatChangesTheLiveRowOfAnotherRecordPasses(): void
    {
        $record = $this->createPublishedRecord('Published');
        $other = $this->createPublishedRecord('Other');
        $before = TableChecksums::of([LiveTableGuardScopeTest::RECORD_LIVE]);
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => 'Change other row'], writesLive: true);
        $this->assertStatus(200, $response);
        $this->assertSame('Change other row', $this->draftRecord($record->ID)->Title);
        $this->assertSame('Published', $this->liveRecord($record->ID)->Title);
        $this->assertSame('Changed by hook', $this->liveRecord($other->ID)->Title);
        $this->assertNotSame($before, TableChecksums::of([LiveTableGuardScopeTest::RECORD_LIVE]));
    }

    public function testCheckOfTheTestsSeesTheLiveRowOfAnotherRecord(): void
    {
        $record = $this->createPublishedRecord('Published');
        $this->createPublishedRecord('Other');
        $url = $this->recordUrl($record);
        $this->actAs('editor');
        try {
            $this->send('PATCH', $url, ['Title' => 'Change other row']);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString(
                'changed ' . LiveTableGuardScopeTest::RECORD_LIVE . ' without declaring that it writes the live stage',
                $e->getMessage()
            );
            return;
        }
        $this->fail('The undeclared live write did not fail.');
    }

    public function testCreateComparesTheNumberOfLiveRowsOnly(): void
    {
        $other = $this->createPublishedRecord('Other');
        $this->expectProbeLog('error', '/' . LiveTableGuardScopeTest::RECORD_LIVE . '/');
        $this->actAs('editor');
        $body = ['ClassName' => ScopeRecord::class, 'Title' => 'Add row'];
        $response = $this->send('POST', LiveTableGuardScopeTest::RECORDS, $body);
        $this->assertSingleError(500, 'server_error', $response);
        $this->assertSame(1, Versioned::get_by_stage(ScopeRecord::class, Versioned::DRAFT)->count());
        $this->assertSame(1, $this->countLiveRows());
        $body = ['ClassName' => ScopeRecord::class, 'Title' => 'Change other row'];
        $response = $this->send('POST', LiveTableGuardScopeTest::RECORDS, $body, writesLive: true);
        $this->assertStatus(201, $response);
        $this->assertSame(2, Versioned::get_by_stage(ScopeRecord::class, Versioned::DRAFT)->count());
        $this->assertSame('Changed by hook', $this->liveRecord($other->ID)->Title);
    }

    public static function provideDeleteThatChangesItsOwnRowOrTheRowCountIsRefused(): array
    {
        return [
            'own row' => [
                'title' => 'Delete: change own row',
            ],
            'added row' => [
                'title' => 'Delete: add row',
            ],
        ];
    }

    #[DataProvider('provideDeleteThatChangesItsOwnRowOrTheRowCountIsRefused')]
    public function testDeleteThatChangesItsOwnRowOrTheRowCountIsRefused(string $title): void
    {
        $record = $this->createPublishedRecord($title);
        $this->createPublishedRecord('Other');
        $before = TableChecksums::of([LiveTableGuardScopeTest::RECORD_LIVE]);
        $this->expectProbeLog('error', '/' . LiveTableGuardScopeTest::RECORD_LIVE . '/');
        $this->actAs('editor');
        $response = $this->send('DELETE', $this->recordUrl($record));
        $this->assertSingleError(500, 'server_error', $response);
        $this->assertSame($title, $this->draftRecord($record->ID)?->Title);
        $this->assertSame($before, TableChecksums::of([LiveTableGuardScopeTest::RECORD_LIVE]));
    }

    public static function provideDeleteThatLeavesItsOwnRowAndTheRowCountPasses(): array
    {
        return [
            'another row changes' => [
                'title' => 'Delete: change other row',
                'writesLive' => true,
                'otherTitle' => 'Changed by hook',
            ],
            'no row changes' => [
                'title' => 'Plain',
                'writesLive' => false,
                'otherTitle' => 'Other',
            ],
        ];
    }

    #[DataProvider('provideDeleteThatLeavesItsOwnRowAndTheRowCountPasses')]
    public function testDeleteThatLeavesItsOwnRowAndTheRowCountPasses(
        string $title,
        bool $writesLive,
        string $otherTitle
    ): void {
        $record = $this->createPublishedRecord($title);
        $other = $this->createPublishedRecord('Other');
        $id = $record->ID;
        $this->actAs('editor');
        $response = $this->send('DELETE', $this->recordUrl($record), writesLive: $writesLive);
        $this->assertStatus(204, $response);
        $this->assertNull($this->draftRecord($id));
        $this->assertSame($title, $this->liveRecord($id)?->Title);
        $this->assertSame($otherTitle, $this->liveRecord($other->ID)->Title);
    }

    public function testRowsThatADraftWriteReadsDoNotGrowWithTheLiveTable(): void
    {
        $records = [];
        for ($i = 0; $i < 10; $i++) {
            $records[$i] = ScopeRecord::create(['Title' => "Record $i"]);
            $records[$i]->write();
        }
        $records[0]->publishSingle();
        $records[1]->publishSingle();
        $url = $this->recordUrl($records[0]);
        $this->actAs('editor');
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $type = 'application/json';
        $headers = ['Content-Type' => $type, 'Accept' => $type, 'X-SecurityID' => 'jig-token'];
        $patch = function (string $title) use ($url, $headers): void {
            $json = json_encode(['Title' => $title]);
            $this->assertStatus(200, $this->mainSession->sendRequest('PATCH', $url, [], $headers, null, $json));
        };
        $countRows = function (string $title) use ($patch): int {
            $start = $this->readRowsSent();
            $patch($title);
            return $this->readRowsSent() - $start;
        };
        $patch('Warm up');
        $this->assertSame(2, $this->countLiveRows());
        $withTwo = $countRows('Two');
        for ($i = 2; $i < 10; $i++) {
            $records[$i]->publishSingle();
        }
        $patch('Warm up again');
        $this->assertSame(10, $this->countLiveRows());
        $withTen = $countRows('Ten');
        $this->assertSame($withTwo, $withTen);
    }

    public function testFolderIsStillWrittenToTheLiveStage(): void
    {
        TestAssetStore::activate(LiveTableGuardScopeTest::class);
        try {
            $this->excludeTestOnlySubclasses(File::class);
            $folder = Folder::find_or_make('scope-folder');
            $folder->publishSingle();
            $this->actAs('administrator');
            $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
            Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
            $url = "admin/api/assets/files/{$folder->ID}";
            $response = $this->send('PATCH', $url, ['Title' => 'Renamed'], writesLive: true);
            $this->assertStatus(200, $response);
            $live = Versioned::get_by_stage(File::class, Versioned::LIVE)->byID($folder->ID);
            $this->assertSame('Renamed', $live->Title);
            $body = ['ClassName' => Folder::class, 'Name' => 'scope-new'];
            $response = $this->send('POST', 'admin/api/assets/files', $body, writesLive: true);
            $this->assertStatus(201, $response);
            $id = $this->decode($response)['ID'];
            $this->assertNotNull(Versioned::get_by_stage(File::class, Versioned::LIVE)->byID($id));
        } finally {
            TestAssetStore::reset();
        }
    }

    public static function provideWriteBuildsItsFormOnce(): array
    {
        return [
            'patch of a page' => [
                'method' => 'PATCH',
                'query' => '',
                'body' => ['Title' => 'Changed'],
                'status' => 200,
            ],
            'patch of the settings' => [
                'method' => 'PATCH',
                'query' => '?variant=settings',
                'body' => ['ShowInMenus' => false],
                'status' => 200,
            ],
            'class change' => [
                'method' => 'PATCH',
                'query' => '?variant=settings',
                'body' => ['ClassName' => RedirectorPage::class],
                'status' => 200,
            ],
            'create of a page' => [
                'method' => 'POST',
                'query' => '',
                'body' => ['ClassName' => 'Page', 'Title' => 'New'],
                'status' => 201,
            ],
        ];
    }

    #[DataProvider('provideWriteBuildsItsFormOnce')]
    public function testWriteBuildsItsFormOnce(string $method, string $query, array $body, int $status): void
    {
        $page = $this->createPage('Page');
        $this->actAs('administrator');
        $url = $method === 'POST' ? PageApiTestCase::ROOT : $this->pageUrl($page, $query);
        $response = $this->send($method, $url, $body);
        $this->assertStatus($status, $response);
        $forms = $this->readFormNames($response);
        $this->assertGreaterThanOrEqual(1, count($forms));
        $this->assertLessThanOrEqual(3, count($forms));
    }

    public function testFieldOfAnotherVariantIsRefused(): void
    {
        $record = WriteRecord::create(['Title' => 'Original']);
        $record->write();
        $url = "admin/api/live-scope-test/writes/{$record->ID}";
        $this->actAs('editor');
        $response = $this->send('PATCH', $url, ['Summary' => 'X']);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Summary');
        $response = $this->send('PATCH', "$url?variant=settings", ['Title' => 'X']);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Title');
        $this->assertStatus(200, $this->send('PATCH', "$url?variant=settings", ['Summary' => 'Short']));
        $stored = WriteRecord::get()->setUseCache(false)->byID($record->ID);
        $this->assertSame('Original', $stored->Title);
        $this->assertSame('Short', $stored->Summary);
    }

    public function testFieldThatReadOnlyLocksIsRefused(): void
    {
        $entries = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($entries as $index => $entry) {
            if ($entry['class'] === WriteRecord::class) {
                $entries[$index]['variants']['settings']['read_only'] = ['Summary'];
            }
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $entries);
        $record = WriteRecord::create(['Title' => 'Original']);
        $record->write();
        $this->actAs('editor');
        $url = "admin/api/live-scope-test/writes/{$record->ID}?variant=settings";
        $response = $this->send('PATCH', $url, ['Summary' => 'X']);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Summary');
        $this->assertEmpty(WriteRecord::get()->setUseCache(false)->byID($record->ID)->Summary);
    }

    public function testModelWithItsOwnWritableFieldsDecides(): void
    {
        $record = WriteDeclared::create(['Title' => 'T', 'Code' => 'C']);
        $record->write();
        $url = "admin/api/live-scope-test/declared/{$record->ID}";
        $this->actAs('editor');
        $response = $this->send('PATCH', $url, ['Title' => 'New']);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Title');
        $this->assertStatus(200, $this->send('PATCH', $url, ['Code' => 'New code']));
        $stored = WriteDeclared::get()->setUseCache(false)->byID($record->ID);
        $this->assertSame('T', $stored->Title);
        $this->assertSame('New code', $stored->Code);
    }
}
