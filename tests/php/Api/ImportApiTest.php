<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ImportHandler;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\ImportApiTest\ImportNote;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Member;
use Symbiote\QueuedJobs\DataObjects\QueuedJobDescriptor;
use Symbiote\QueuedJobs\Services\QueuedJobService;

class ImportApiTest extends ApiTestCase
{
    private const IMPORT_PATH = 'import-test/import-notes:import';

    private const JOB_PATTERN = '#/admin/api/admin/jobs/(\d+)$#';

    protected static $extra_dataobjects = [
        ImportNote::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->merge(ResourceRegistry::class, 'served_classes', [
            ['class' => ImportNote::class, 'module' => 'import-test', 'name' => 'import-notes', 'importable' => true],
        ]);
        Config::modify()->set(QueuedJobService::class, 'memory_limit', '2G');
    }

    public static function provideDryRunOfValidRowsWritesNothing(): array
    {
        return [
            'three valid rows' => [
                'csv' => "Title,Email\nOne,one@example.com\nTwo,two@example.com\nThree,three@example.com",
                'total' => 3,
            ],
        ];
    }

    #[DataProvider('provideDryRunOfValidRowsWritesNothing')]
    public function testDryRunOfValidRowsWritesNothing(string $csv, int $total): void
    {
        $this->actAs('editor');
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => $csv, 'dryRun' => true]);
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        ksort($body);
        $this->assertSame(['created' => $total, 'dryRun' => true, 'errors' => [], 'total' => $total, 'updated' => 0], $body);
        $this->assertSame($before, $this->noteCount());
    }

    public function testDryRunWithRowMissingTitleListsTheRowError(): void
    {
        $this->actAs('editor');
        $before = $this->noteCount();
        $csv = "Title,Email\nOne,one@example.com\n,two@example.com\nThree,three@example.com";
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => $csv, 'dryRun' => true]);
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertTrue($body['dryRun']);
        $this->assertSame(3, $body['total']);
        $this->assertSame(2, $body['created']);
        $this->assertSame(0, $body['updated']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame(2, $body['errors'][0]['row']);
        $this->assertSame('Title', $body['errors'][0]['field']);
        $this->assertSame('validation_failed', $body['errors'][0]['code']);
        $this->assertIsString($body['errors'][0]['value']);
        $this->assertNotSame('', $body['errors'][0]['value']);
        $this->assertSame($before, $this->noteCount());
    }

    public static function provideUnknownHeaderKeyIsFieldNotWritable(): array
    {
        return [
            'dry run' => ['dryRun' => true],
            'real run' => ['dryRun' => false],
        ];
    }

    #[DataProvider('provideUnknownHeaderKeyIsFieldNotWritable')]
    public function testUnknownHeaderKeyIsFieldNotWritable(bool $dryRun): void
    {
        $this->actAs('editor');
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => "Title,Secret\nOne,x", 'dryRun' => $dryRun]);
        $this->assertApiError($response, 422, 'field_not_writable', 'Secret');
        $this->assertSame(0, $this->decode($response)['errors'][0]['row']);
        $this->assertSame($before, $this->noteCount());
    }

    public function testRealImportOfValidRowsWritesTheRows(): void
    {
        $this->actAs('editor');
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => "Title,Email\nOne,one@example.com\nTwo,two@example.com"]);
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertFalse($body['dryRun']);
        $this->assertSame(2, $body['total']);
        $this->assertSame(2, $body['created']);
        $this->assertSame(0, $body['updated']);
        $this->assertSame([], $body['errors']);
        $this->assertSame($before + 2, $this->noteCount());
        $this->assertSame('one@example.com', ImportNote::get()->filter('Title', 'One')->first()->Email);
        $this->assertSame(1, ImportNote::get()->filter('Title', 'Two')->count());
    }

    public function testRealImportWithOneBadRowWritesNoRow(): void
    {
        $this->actAs('editor');
        $before = $this->noteCount();
        $csv = "Title,Email\nOne,one@example.com\n,two@example.com\nThree,three@example.com";
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => $csv, 'dryRun' => false]);
        $this->assertApiError($response, 422, 'validation_failed', 'Title');
        $body = $this->decode($response);
        $this->assertSame('error', $body['status']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame(2, $body['errors'][0]['row']);
        $this->assertSame($before, $this->noteCount());
        $this->assertSame(0, ImportNote::get()->filter('Title', ['One', 'Three'])->count());
    }

    public function testRowWithIDOfExistingRecordUpdatesIt(): void
    {
        $this->actAs('editor');
        $note = ImportNote::create(['Title' => 'Old', 'Email' => 'old@example.com']);
        $note->write();
        $id = $note->ID;
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => "ID,Title\n$id,New"]);
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertSame(1, $body['total']);
        $this->assertSame(0, $body['created']);
        $this->assertSame(1, $body['updated']);
        $this->assertSame([], $body['errors']);
        $this->assertSame($before, $this->noteCount());
        $this->assertSame('New', $this->storedColumn('Title', $id));
        $this->assertSame('old@example.com', $this->storedColumn('Email', $id));
    }

    public function testRowWithUnknownIDIsRowErrorNotFound(): void
    {
        $this->actAs('editor');
        $missingID = (int) ImportNote::get()->max('ID') + 1000;
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => "ID,Title\n$missingID,Ghost\n,Fine", 'dryRun' => true]);
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertSame(2, $body['total']);
        $this->assertSame(1, $body['created']);
        $this->assertSame(0, $body['updated']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame(1, $body['errors'][0]['row']);
        $this->assertSame('not_found', $body['errors'][0]['code']);
        $this->assertSame($before, $this->noteCount());
    }

    public function testViewerWithoutCanCreateIsForbidden(): void
    {
        $this->actAs('viewer');
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => "Title\nOne"]);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame($before, $this->noteCount());
    }

    public function testNonJsonBodyIsUnsupportedMediaType(): void
    {
        $this->actAs('editor');
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => "Title\nOne"], true, ['Content-Type' => 'text/csv']);
        $this->assertApiError($response, 415, 'unsupported_media_type');
        $this->assertSame($before, $this->noteCount());
    }

    public function testCsvOverOneMegabyteIsValidationFailedOnCsv(): void
    {
        $this->actAs('editor');
        $csv = "Title\n" . str_repeat('a', 1048576);
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => $csv, 'dryRun' => true]);
        $this->assertApiError($response, 422, 'validation_failed', 'csv');
        $this->assertSame($before, $this->noteCount());
    }

    public function testByteOrderMarkBeforeHeaderIsIgnored(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => "\xEF\xBB\xBFTitle\nOne", 'dryRun' => true]);
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertSame(1, $body['total']);
        $this->assertSame(1, $body['created']);
        $this->assertSame([], $body['errors']);
    }

    public function testImportOnARecordAddressIsActionNotAvailable(): void
    {
        $this->actAs('editor');
        $note = ImportNote::create(['Title' => 'Old']);
        $note->write();
        $id = $note->ID;
        $response = $this->apiPost("import-test/import-notes/$id:import", ['csv' => "Title\nOne"]);
        $this->assertApiError($response, 422, 'action_not_available');
        $this->assertSame('Old', $this->storedColumn('Title', $id));
    }

    public function testRootListsImportOnlyUnderImportableResource(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('');
        $this->assertSame(200, $response->getStatusCode());
        $modules = $this->decode($response)['modules'];
        $this->assertContains('import', $modules['import-test']['resources']['import-notes']['collectionActions']);
        $pageActions = $modules['cms']['resources']['pages']['collectionActions'];
        $this->assertNotContains('import', $pageActions);
        $this->assertContains('export', $pageActions);
        $this->actAs('admin');
        $adminModules = $this->decode($this->apiGet(''))['modules'];
        $this->assertNotContains('import', $adminModules['framework']['resources']['members']['collectionActions']);
    }

    public function testImportOnResourceThatIsNotImportableIsNotFound(): void
    {
        $this->actAs('editor');
        $before = SiteTree::get()->count();
        $response = $this->apiPost('cms/pages:import', ['csv' => "Title\nImported page"]);
        $this->assertApiError($response, 404, 'not_found');
        $this->assertSame($before, SiteTree::get()->count());
    }

    public function testRealImportAboveSyncLimitQueuesAJobWithTheCountsAsResult(): void
    {
        $this->actAs('editor');
        Config::modify()->set(ImportHandler::class, 'sync_limit', 2);
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => "Title\nOne\nTwo\nThree"]);
        $this->assertSame(202, $response->getStatusCode());
        $location = (string) $response->getHeader('Location');
        $this->assertMatchesRegularExpression(ImportApiTest::JOB_PATTERN, $location);
        preg_match(ImportApiTest::JOB_PATTERN, $location, $matches);
        $jobID = (int) $matches[1];
        $body = $this->decode($response);
        $this->assertSame($jobID, $body['id']);
        $this->assertSame('queued', $body['status']);
        $this->assertSame($before, $this->noteCount());
        $editor = Member::get()->filter('Email', 'editor@example.com')->first();
        $this->assertSame((int) $editor->ID, (int) QueuedJobDescriptor::get()->byID($jobID)->RunAsID);
        QueuedJobService::singleton()->runJob($jobID);
        $job = $this->apiGet("admin/jobs/$jobID");
        $this->assertSame(200, $job->getStatusCode());
        $jobBody = $this->decode($job);
        $this->assertSame('complete', $jobBody['status']);
        $this->assertSame($jobBody['links']['self'] . '/result', $jobBody['links']['result']);
        $result = $this->apiGet("admin/jobs/$jobID/result");
        $this->assertSame(200, $result->getStatusCode());
        $this->assertStringStartsWith('application/json', (string) $result->getHeader('Content-Type'));
        $resultBody = $this->decode($result);
        $this->assertSame(3, $resultBody['created']);
        $this->assertSame(0, $resultBody['updated']);
        $this->assertSame(3, $resultBody['total']);
        $this->assertSame([], $resultBody['errors']);
        $this->assertSame($before + 3, $this->noteCount());
    }

    public function testDryRunAboveSyncLimitStillAnswersInTheRequest(): void
    {
        $this->actAs('editor');
        Config::modify()->set(ImportHandler::class, 'sync_limit', 2);
        $jobsBefore = QueuedJobDescriptor::get()->count();
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => "Title\nOne\nTwo\nThree", 'dryRun' => true]);
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertTrue($body['dryRun']);
        $this->assertSame(3, $body['created']);
        $this->assertSame($jobsBefore, QueuedJobDescriptor::get()->count());
        $this->assertSame($before, $this->noteCount());
    }

    public function testRealImportAtExactlySyncLimitRunsInTheRequest(): void
    {
        $this->actAs('editor');
        Config::modify()->set(ImportHandler::class, 'sync_limit', 3);
        $jobsBefore = QueuedJobDescriptor::get()->count();
        $before = $this->noteCount();
        $response = $this->apiPost(ImportApiTest::IMPORT_PATH, ['csv' => "Title\nOne\nTwo\nThree"]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(3, $this->decode($response)['created']);
        $this->assertSame($jobsBefore, QueuedJobDescriptor::get()->count());
        $this->assertSame($before + 3, $this->noteCount());
    }

    public function testPlainCreateOnImportableResourceStillAnswers201(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('import-test/import-notes', ['Title' => 'Single']);
        $this->assertSame(201, $response->getStatusCode());
        $id = $this->decode($response)['ID'];
        $this->assertStringEndsWith("/admin/api/import-test/import-notes/$id", (string) $response->getHeader('Location'));
        $this->assertSame(1, ImportNote::get()->filter('Title', 'Single')->count());
    }

    public function testImportActionAddsNoFlagToRecordMetaCan(): void
    {
        $this->actAs('editor');
        $note = ImportNote::create(['Title' => 'Old']);
        $note->write();
        $response = $this->apiGet("import-test/import-notes/{$note->ID}");
        $this->assertSame(200, $response->getStatusCode());
        $can = $this->decode($response)['meta']['can'];
        $this->assertIsArray($can);
        $this->assertArrayNotHasKey('import', $can);
    }

    private function noteCount(): int
    {
        return ImportNote::get()->count();
    }

    private function storedColumn(string $column, int|string $id): string
    {
        return (string) DB::prepared_query(
            "SELECT \"$column\" FROM \"ImportApiTest_ImportNote\" WHERE \"ID\" = ?",
            [$id]
        )->value();
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
