<?php

namespace SilverStripe\Admin\Tests\Api;

use League\Csv\Reader;
use Page;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use SilverStripe\Admin\Api\ActionRegistry;
use SilverStripe\Admin\Tests\Api\JobsApiTest\RefusingCollectionHandler;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Member;
use SilverStripe\Versioned\Versioned;
use Symbiote\QueuedJobs\DataObjects\QueuedJobDescriptor;
use Symbiote\QueuedJobs\Services\QueuedJobService;

class JobsApiTest extends ApiTestCase
{
    private const JOB_PATTERN = '#/admin/api/admin/jobs/(\d+)$#';

    private int $alphaID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(QueuedJobService::class, 'memory_limit', '2G');
        $alpha = Page::create(['Title' => 'Alpha', 'URLSegment' => 'jobs-alpha']);
        $alpha->write();
        $this->alphaID = $alpha->ID;
        Page::create(['Title' => 'Beta', 'URLSegment' => 'jobs-beta'])->write();
        Page::create(['Title' => 'Hidden', 'URLSegment' => 'jobs-hidden', 'CanViewType' => 'OnlyTheseUsers'])->write();
    }

    protected function tearDown(): void
    {
        $exports = ASSETS_PATH . '/.exports';
        if (is_dir($exports)) {
            $files = new RecursiveIteratorIterator(
                new RecursiveDirectoryIterator($exports, RecursiveDirectoryIterator::SKIP_DOTS),
                RecursiveIteratorIterator::CHILD_FIRST
            );
            foreach ($files as $file) {
                $file->isDir() ? rmdir($file->getPathname()) : unlink($file->getPathname());
            }
            rmdir($exports);
        }
        parent::tearDown();
    }

    public function testEditorExportAnswers202WithLocationAndJobBody(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('cms/pages:export', new \stdClass());
        $this->assertSame(202, $response->getStatusCode());
        $location = $response->getHeader('Location');
        $this->assertMatchesRegularExpression(JobsApiTest::JOB_PATTERN, (string) $location);
        $id = $this->parseJobID($location);
        $body = $this->decode($response);
        $this->assertSame($id, $body['id'] ?? null);
        $this->assertSame('queued', $body['status'] ?? null);
        $this->assertSame($location, $body['links']['self'] ?? null);
        $descriptor = QueuedJobDescriptor::get()->byID($id);
        $this->assertNotNull($descriptor);
        $editor = Member::get()->filter('Email', 'editor@example.com')->first();
        $this->assertSame((int) $editor->ID, (int) $descriptor->RunAsID);
    }

    public function testTwoExportsByTheSameUserQueueTwoJobs(): void
    {
        $this->actAs('editor');
        $before = $this->jobCount();
        $first = $this->apiPost('cms/pages:export', new \stdClass());
        $second = $this->apiPost('cms/pages:export', new \stdClass());
        $this->assertSame(202, $first->getStatusCode());
        $this->assertSame(202, $second->getStatusCode());
        $this->assertNotSame($this->parseJobID($first->getHeader('Location')), $this->parseJobID($second->getHeader('Location')));
        $this->assertSame($before + 2, $this->jobCount());
    }

    public function testJobReadBeforeItRunsIsQueuedWithNoResultLink(): void
    {
        $this->actAs('editor');
        $id = $this->queueExport();
        $response = $this->apiGet("admin/jobs/$id");
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(['id', 'links', 'progress', 'status'], $keys);
        $this->assertSame($id, $body['id']);
        $this->assertSame('queued', $body['status']);
        $this->assertSame(['processed' => 0, 'total' => (int) QueuedJobDescriptor::get()->byID($id)->TotalSteps], $body['progress']);
        $this->assertArrayHasKey('self', $body['links']);
        $this->assertStringEndsWith("/admin/api/admin/jobs/$id", $body['links']['self']);
        $this->assertArrayNotHasKey('result', $body['links']);
    }

    public function testRunJobIsCompleteAndResultIsCsvOfViewablePages(): void
    {
        $this->actAs('editor');
        $id = $this->queueExport();
        QueuedJobService::singleton()->runJob($id);
        $editor = Member::get()->filter('Email', 'editor@example.com')->first();
        $expectedTitles = Versioned::withVersionedMode(function () use ($editor) {
            Versioned::set_stage(Versioned::DRAFT);
            $titles = [];
            foreach (SiteTree::get() as $page) {
                if ($page->canView($editor)) {
                    $titles[] = $page->Title;
                }
            }
            sort($titles);
            return $titles;
        });
        $job = $this->apiGet("admin/jobs/$id");
        $this->assertSame(200, $job->getStatusCode());
        $jobBody = $this->decode($job);
        $this->assertSame('complete', $jobBody['status']);
        $this->assertSame($jobBody['progress']['total'], $jobBody['progress']['processed']);
        $this->assertSame($jobBody['links']['self'] . '/result', $jobBody['links']['result'] ?? null);
        $result = $this->apiGet("admin/jobs/$id/result");
        $this->assertSame(200, $result->getStatusCode());
        $this->assertStringStartsWith('text/csv', $result->getHeader('Content-Type'));
        $this->assertStringContainsString('attachment', $result->getHeader('Content-Disposition'));
        $this->assertStringContainsString('.csv', $result->getHeader('Content-Disposition'));
        $summaryFields = SiteTree::singleton()->summaryFields();
        $rows = iterator_to_array(Reader::createFromString($result->getBody())->getRecords(), false);
        $this->assertSame(array_values($summaryFields), array_shift($rows));
        $this->assertCount(count($expectedTitles), $rows);
        $titleIndex = array_search('Title', array_keys($summaryFields));
        $titles = array_column($rows, $titleIndex);
        sort($titles);
        $this->assertSame($expectedTitles, $titles);
        $this->assertContains('Alpha', $titles);
        $this->assertContains('Beta', $titles);
        $this->assertNotContains('Hidden', $titles);
    }

    public function testResultOfAJobThatHasNotRunIsConflict(): void
    {
        $this->actAs('editor');
        $id = $this->queueExport();
        $this->assertApiError($this->apiGet("admin/jobs/$id/result"), 409, 'job_not_complete');
    }

    public function testAnotherUsersJobAndAnUnknownJobAreNotFound(): void
    {
        $this->actAs('editor');
        $id = $this->queueExport();
        $this->assertSame(200, $this->apiGet("admin/jobs/$id")->getStatusCode());
        $this->actAs('viewer');
        $this->assertApiError($this->apiGet("admin/jobs/$id"), 404, 'not_found');
        $this->assertApiError($this->apiGet("admin/jobs/$id/result"), 404, 'not_found');
        $unknownID = (int) QueuedJobDescriptor::get()->max('ID') + 1000;
        $this->assertApiError($this->apiGet("admin/jobs/$unknownID"), 404, 'not_found');
    }

    public function testAnonymousUserGets401OnExportJobAndResult(): void
    {
        $editor = Member::get()->filter('Email', 'editor@example.com')->first();
        $descriptor = QueuedJobDescriptor::create(['JobTitle' => 'Test job', 'JobStatus' => 'New', 'RunAsID' => $editor->ID]);
        $descriptor->write();
        $id = $descriptor->ID;
        $this->loginAnonymously();
        $this->assertApiError($this->apiGet("admin/jobs/$id"), 401, 'unauthenticated');
        $this->assertApiError($this->apiGet("admin/jobs/$id/result"), 401, 'unauthenticated');
        $before = $this->jobCount();
        $this->assertApiError($this->apiPost('cms/pages:export', new \stdClass()), 401, 'unauthenticated');
        $this->assertSame($before, $this->jobCount());
    }

    public function testExportOnARecordAddressIsActionNotAvailable(): void
    {
        $this->actAs('editor');
        $before = $this->jobCount();
        $response = $this->apiPost("cms/pages/{$this->alphaID}:export", new \stdClass());
        $this->assertApiError($response, 422, 'action_not_available');
        $this->assertSame($before, $this->jobCount());
    }

    public function testUserWhoCannotViewTheCollectionGetsForbiddenAndNoJob(): void
    {
        $this->actAs('none');
        $before = $this->jobCount();
        $this->assertApiError($this->apiPost('cms/pages:export', new \stdClass()), 403, 'forbidden');
        $this->assertSame($before, $this->jobCount());
    }

    public function testRootListsExportUnderCollectionActions(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('');
        $this->assertSame(200, $response->getStatusCode());
        $actions = $this->decode($response)['modules']['cms']['resources']['pages']['collectionActions'] ?? null;
        $this->assertIsArray($actions);
        $this->assertTrue(array_is_list($actions));
        $this->assertContains('export', $actions);
    }

    public function testPageMetaCanHasNoExportFlagAndKeepsRecordActionFlags(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->alphaID}");
        $this->assertSame(200, $response->getStatusCode());
        $can = $this->decode($response)['meta']['can'] ?? [];
        $this->assertArrayHasKey('publish', $can);
        $this->assertIsBool($can['publish']);
        $this->assertArrayNotHasKey('export', $can);
    }

    public function testBatchPublishWithIdsStillWorks(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('cms/pages:publish', ['ids' => [$this->alphaID]]);
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertSame([], $body['errors']);
        $this->assertSame([], $body['removed']);
        $this->assertSame([$this->alphaID], array_map(fn (array $item) => (int) $item['ID'], $body['items']));
        $this->assertSame(1, (int) DB::prepared_query('SELECT COUNT(*) FROM "SiteTree_Live" WHERE "ID" = ?', [$this->alphaID])->value());
    }

    public function testAdminMenuStillAnswers(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('admin/menu');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertIsArray($this->decode($response)['items'] ?? null);
    }

    public function testAdminCodeNamesNoClassOfQueuedJobsOrQueuedExport(): void
    {
        $root = dirname(__DIR__, 3) . '/code';
        $offenders = [];
        $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, RecursiveDirectoryIterator::SKIP_DOTS));
        foreach ($files as $file) {
            if ($file->getExtension() !== 'php') {
                continue;
            }
            if (preg_match('/Symbiote\\\\{1,2}QueuedJobs\\\\{1,2}|GridfieldQueuedExport\\\\{1,2}/', file_get_contents($file->getPathname())) === 1) {
                $offenders[] = substr($file->getPathname(), strlen($root) + 1);
            }
        }
        sort($offenders);
        $this->assertSame([], $offenders);
    }

    public function testThrowFromACollectionHandlerRollsBackItsWrite(): void
    {
        Config::modify()->merge(ActionRegistry::class, 'actions', [[
            'name' => 'test-refuse',
            'classes' => [SiteTree::class],
            'can' => 'canView',
            'collection' => true,
            'handler' => RefusingCollectionHandler::class,
        ]]);
        $this->actAs('editor');
        $response = $this->apiPost('cms/pages:test-refuse', ['pageID' => $this->alphaID]);
        $this->assertApiError($response, 418, 'test_refused');
        $this->assertSame('Alpha', DB::prepared_query('SELECT "Title" FROM "SiteTree" WHERE "ID" = ?', [$this->alphaID])->value());
    }

    private function queueExport(): int
    {
        $response = $this->apiPost('cms/pages:export', new \stdClass());
        $this->assertSame(202, $response->getStatusCode());
        return $this->parseJobID($response->getHeader('Location'));
    }

    private function parseJobID(?string $location): int
    {
        preg_match(JobsApiTest::JOB_PATTERN, (string) $location, $matches);
        return (int) ($matches[1] ?? 0);
    }

    private function jobCount(): int
    {
        return QueuedJobDescriptor::get()->count();
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
