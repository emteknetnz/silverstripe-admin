<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\FieldType\DBDatetime;
use stdClass;

class ExportQueryCountTest extends PageApiTestCase
{
    private const FILES = 'admin/api/assets/files:export';

    private const PAGES = 'admin/api/cms/pages:export';

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(static::class);
        $this->excludeTestOnlySubclasses(File::class);
    }

    protected function tearDown(): void
    {
        DBDatetime::clear_mock_now();
        TestAssetStore::reset();
        parent::tearDown();
    }

    private function createFile(Folder $folder, string $name, array $extra = []): void
    {
        $file = File::create(['ParentID' => $folder->ID] + $extra);
        $file->setFromString('Some notes', $folder->Name . '/' . $name);
        $file->write();
    }

    private function export(string $url, array|object $body): HTTPResponse
    {
        $response = $this->send('POST', $url, $body, 'error');
        $this->assertStatus(200, $response);
        return $response;
    }

    /**
     * A write clears the permission caches, so the second export is the one that is counted
     *
     * @return array{0: int, 1: int} The rows beside the header and the query count
     */
    private function measureExport(string $url): array
    {
        $this->export($url, new stdClass());
        $response = $this->export($url, new stdClass());
        $lines = explode("\r\n", rtrim((string) $response->getBody(), "\r\n"));
        return [count($lines) - 1, $this->queryCountOf($response)];
    }

    public static function provideExportCostsFewQueries(): array
    {
        $rows = [];
        foreach (['files' => 11, 'pages' => 29] as $kind => $limit) {
            foreach (['administrator', 'editor'] as $role) {
                $rows["$kind as $role"] = ['kind' => $kind, 'role' => $role, 'limit' => $limit];
            }
        }
        return $rows;
    }

    #[DataProvider('provideExportCostsFewQueries')]
    public function testExportCostsFewQueries(string $kind, string $role, int $limit): void
    {
        $url = $kind === 'files' ? ExportQueryCountTest::FILES : ExportQueryCountTest::PAGES;
        $folder = $kind === 'files' ? Folder::find_or_make('Export') : null;
        $createRows = function (int $from, int $to) use ($folder): void {
            for ($i = $from; $i <= $to; $i++) {
                if ($folder) {
                    $this->createFile($folder, "row$i.txt");
                } else {
                    $this->createPublishedPage("Row $i");
                }
            }
        };
        $createRows(1, 2);
        $this->actAs($role);
        [$fewRows, $fewQueries] = $this->measureExport($url);
        $createRows(3, 10);
        $this->actAs($role);
        [$manyRows, $manyQueries] = $this->measureExport($url);
        // The folder is a row of the files export too
        $extra = $folder ? 1 : 0;
        $this->assertSame(2 + $extra, $fewRows);
        $this->assertSame(10 + $extra, $manyRows);
        $this->assertGreaterThan(0, $fewQueries);
        $this->assertLessThanOrEqual($limit, $fewQueries);
        $this->assertSame($fewQueries, $manyQueries);
    }

    public static function provideFilesExportHoldsNoHiddenRow(): array
    {
        return [
            'administrator' => ['role' => 'administrator', 'seesHidden' => true],
            'editor' => ['role' => 'editor', 'seesHidden' => false],
        ];
    }

    #[DataProvider('provideFilesExportHoldsNoHiddenRow')]
    public function testFilesExportHoldsNoHiddenRow(string $role, bool $seesHidden): void
    {
        DBDatetime::set_mock_now('2026-01-15 10:00:01');
        $folder = Folder::find_or_make('Export');
        $this->createFile($folder, 'alpha.txt');
        $this->createFile($folder, 'hidden.txt', ['CanViewType' => 'OnlyTheseUsers']);
        $this->actAs($role);
        $response = $this->export(ExportQueryCountTest::FILES, ['sort' => 'Title']);
        $time = '"2026-01-15 10:00:01"';
        $expected = "\xEF\xBB\xBF" . "Title,Name,\"Parent ID\",Created,\"Last edited\"\r\n"
            . "Export,Export,0,$time,$time\r\n"
            . "alpha,alpha.txt,$folder->ID,$time,$time\r\n"
            . ($seesHidden ? "hidden,hidden.txt,$folder->ID,$time,$time\r\n" : '');
        $this->assertSame($expected, (string) $response->getBody());
    }

    public static function providePagesExportHoldsNoHiddenRow(): array
    {
        return [
            'administrator' => ['role' => 'administrator', 'seesHidden' => true],
            'editor' => ['role' => 'editor', 'seesHidden' => false],
        ];
    }

    #[DataProvider('providePagesExportHoldsNoHiddenRow')]
    public function testPagesExportHoldsNoHiddenRow(string $role, bool $seesHidden): void
    {
        DBDatetime::set_mock_now('2026-01-15 10:00:01');
        $this->createPublishedPage('Row 1');
        $this->createHiddenPage('Secret');
        $this->actAs($role);
        $response = $this->export(ExportQueryCountTest::PAGES, ['sort' => 'Title']);
        $time = '"2026-01-15 10:00:01"';
        $expected = "\xEF\xBB\xBF"
            . "\"Page name\",\"Navigation label\",\"URL segment\",\"Parent page\",Sort,\"Show in menus?\",\"Last edited\"\r\n"
            . "\"Row 1\",,row-1,0,1,1,$time\r\n"
            . ($seesHidden ? "Secret,,secret,0,2,1,$time\r\n" : '');
        $this->assertSame($expected, (string) $response->getBody());
    }
}
