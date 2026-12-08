<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Versioned\Versioned;
use stdClass;
use Symbiote\AdvancedWorkflow\DataObjects\WorkflowDefinition;
use Symbiote\AdvancedWorkflow\Extensions\WorkflowEmbargoExpiryExtension;
use Symbiote\AdvancedWorkflow\Jobs\WorkflowPublishTargetJob;
use Symbiote\QueuedJobs\DataObjects\QueuedJobDescriptor;
use Symbiote\QueuedJobs\Services\QueuedJobService;

class ScheduleApiTest extends ApiTestCase
{
    protected static $required_extensions = [
        SiteTree::class => [WorkflowEmbargoExpiryExtension::class],
    ];

    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        DBDatetime::set_mock_now('2026-01-01 10:00:00');
        $page = Page::create(['Title' => 'Scheduled page', 'URLSegment' => 'scheduled-page']);
        $page->write();
        $this->pageID = $page->ID;
    }

    protected function tearDown(): void
    {
        DBDatetime::clear_mock_now();
        parent::tearDown();
    }

    public function testFieldPatchOfPublishOnDateQueuesPublishJob(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['PublishOnDate' => '2026-02-01 09:00:00']);
        $this->assertSame(200, $response->getStatusCode());
        $page = $this->draftPage($this->pageID);
        $this->assertSame('2026-02-01 09:00:00', $page->PublishOnDate);
        $this->assertGreaterThan(0, $page->PublishJobID);
        $job = QueuedJobDescriptor::get()->byID($page->PublishJobID);
        $this->assertNotNull($job);
        $this->assertSame('2026-02-01 09:00:00', $job->StartAfter);
        $this->assertSame(WorkflowPublishTargetJob::class, $job->Implementation);
    }

    public function testScheduleByAdminStoresDateQueuesJobAndAnswersWithRecord(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->pageID}:schedule", ['publishOn' => '2026-02-01T09:00:00']);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->pageID, $this->decode($response)['ID']);
        $page = $this->draftPage($this->pageID);
        $this->assertSame('2026-02-01 09:00:00', $page->PublishOnDate);
        $this->assertGreaterThan(0, $page->PublishJobID);
        $this->assertSame('2026-02-01 09:00:00', QueuedJobDescriptor::get()->byID($page->PublishJobID)?->StartAfter);
        $this->assertEmpty($page->UnPublishJobID);
    }

    public function testScheduleByEditorWhoCannotPublishIsForbidden(): void
    {
        $group = Group::create(['Title' => 'Other group']);
        $group->write();
        $page = $this->draftPage($this->pageID);
        $page->CanEditType = 'OnlyTheseUsers';
        $page->EditorGroups()->add($group);
        $page->write();
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->pageID}:schedule", ['publishOn' => '2026-02-01T09:00:00']);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertEmpty($this->draftPage($this->pageID)->PublishOnDate);
        $this->assertSame(0, $this->scheduleJobCount());
    }

    public static function provideRefusedScheduleBodyChangesNothing(): array
    {
        return [
            'unpublish before publish' => [
                'body' => ['publishOn' => '2026-03-01T09:00:00', 'unpublishOn' => '2026-02-01T09:00:00'],
                'code' => 'invalid_schedule',
                'field' => 'unpublishOn',
            ],
            'malformed date' => [
                'body' => ['publishOn' => 'next tuesday'],
                'code' => 'invalid_schedule',
                'field' => 'publishOn',
            ],
            'date not in the future' => [
                'body' => ['publishOn' => '2025-12-31T09:00:00'],
                'code' => 'invalid_schedule',
                'field' => 'publishOn',
            ],
            'key other than the two dates' => [
                'body' => ['PublishOnDate' => '2026-02-01 09:00:00'],
                'code' => 'field_not_writable',
                'field' => 'PublishOnDate',
            ],
        ];
    }

    #[DataProvider('provideRefusedScheduleBodyChangesNothing')]
    public function testRefusedScheduleBodyChangesNothing(array $body, string $code, string $field): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->pageID}:schedule", $body);
        $this->assertApiError($response, 422, $code, $field);
        $page = $this->draftPage($this->pageID);
        $this->assertEmpty($page->PublishOnDate);
        $this->assertEmpty($page->UnPublishOnDate);
        $this->assertSame(0, $this->scheduleJobCount());
    }

    public function testCancelScheduleClearsBothDatesAndDeletesBothJobs(): void
    {
        $page = $this->draftPage($this->pageID);
        $page->PublishOnDate = '2026-02-01 09:00:00';
        $page->UnPublishOnDate = '2026-03-01 09:00:00';
        $page->write();
        $scheduled = $this->draftPage($this->pageID);
        $publishJobID = $scheduled->PublishJobID;
        $unpublishJobID = $scheduled->UnPublishJobID;
        $this->assertGreaterThan(0, $publishJobID);
        $this->assertGreaterThan(0, $unpublishJobID);
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->pageID}:cancel-schedule", new stdClass());
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->pageID, $this->decode($response)['ID']);
        $cancelled = $this->draftPage($this->pageID);
        $this->assertEmpty($cancelled->PublishOnDate);
        $this->assertEmpty($cancelled->UnPublishOnDate);
        $this->assertEmpty($cancelled->PublishJobID);
        $this->assertEmpty($cancelled->UnPublishJobID);
        $this->assertNull(QueuedJobDescriptor::get()->byID($publishJobID));
        $this->assertNull(QueuedJobDescriptor::get()->byID($unpublishJobID));
    }

    public function testRunningPublishJobPublishesPageAndClearsPublishOnDate(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->pageID}:schedule", ['publishOn' => '2026-02-01T09:00:00']);
        $this->assertSame(200, $response->getStatusCode());
        $jobID = $this->draftPage($this->pageID)->PublishJobID;
        $this->assertFalse($this->isLive($this->pageID));
        DBDatetime::set_mock_now('2026-02-01 09:01:00');
        $this->runJob($jobID);
        $this->assertTrue($this->isLive($this->pageID));
        $this->assertEmpty($this->draftPage($this->pageID)->PublishOnDate);
    }

    public function testRunningUnpublishJobRemovesLiveRow(): void
    {
        $this->draftPage($this->pageID)->publishRecursive();
        $this->assertTrue($this->isLive($this->pageID));
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->pageID}:schedule", ['unpublishOn' => '2026-02-01T09:00:00']);
        $this->assertSame(200, $response->getStatusCode());
        $jobID = $this->draftPage($this->pageID)->UnPublishJobID;
        $this->assertGreaterThan(0, $jobID);
        DBDatetime::set_mock_now('2026-02-01 09:01:00');
        $this->runJob($jobID);
        $this->assertFalse($this->isLive($this->pageID));
        $this->assertEmpty($this->draftPage($this->pageID)->UnPublishOnDate);
    }

    public function testScheduleStateShowsDatesAndJobLink(): void
    {
        $this->actAs('admin');
        $this->assertSame(
            200,
            $this->apiPost("cms/pages/{$this->pageID}:schedule", ['publishOn' => '2026-02-01T09:00:00'])->getStatusCode()
        );
        $jobID = $this->draftPage($this->pageID)->PublishJobID;
        $response = $this->apiGet("cms/pages/{$this->pageID}/schedule");
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertEqualsCanonicalizing(
            ['publishOn', 'unpublishOn', 'desiredPublishOn', 'desiredUnpublishOn', 'publishJob', 'unpublishJob'],
            array_keys($body)
        );
        $this->assertSame('2026-02-01T09:00:00', $body['publishOn']);
        $this->assertNull($body['unpublishOn']);
        $this->assertNull($body['desiredPublishOn']);
        $this->assertNull($body['desiredUnpublishOn']);
        $this->assertNull($body['unpublishJob']);
        $this->assertStringEndsWith("/admin/api/admin/jobs/$jobID", $body['publishJob']);
    }

    public function testScheduleStateOfUnscheduledPageIsAllNull(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schedule");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertEquals(
            [
                'publishOn' => null,
                'unpublishOn' => null,
                'desiredPublishOn' => null,
                'desiredUnpublishOn' => null,
                'publishJob' => null,
                'unpublishJob' => null,
            ],
            $this->decode($response)
        );
    }

    public function testPendingListFilterReturnsOnlyScheduledPage(): void
    {
        Page::create(['Title' => 'Unscheduled page', 'URLSegment' => 'unscheduled-page'])->write();
        $page = $this->draftPage($this->pageID);
        $page->PublishOnDate = '2026-02-01 09:00:00';
        $page->write();
        $this->actAs('admin');
        $response = $this->apiGet(
            'cms/pages',
            ['filter' => ['PublishOnDate:GreaterThan' => '2026-01-01 10:00:00'], 'sort' => 'PublishOnDate']
        );
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertSame([$this->pageID], array_column($body['items'], 'ID'));
        $this->assertSame(1, $body['total']);
        $this->assertArrayNotHasKey('PublishOnDate', $body['items'][0]);
    }

    public function testScheduleIsRefusedWhenWorkflowDefinitionApplies(): void
    {
        $this->applyWorkflowDefinition();
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->pageID}:schedule", ['publishOn' => '2026-02-01T09:00:00']);
        $this->assertApiError($response, 422, 'workflow_in_effect');
        $this->assertEmpty($this->draftPage($this->pageID)->PublishOnDate);
        $this->assertSame(0, $this->scheduleJobCount());
    }

    public function testDesiredPublishDatePatchUnderWorkflowQueuesNoJob(): void
    {
        $this->applyWorkflowDefinition();
        $this->actAs('admin');
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['DesiredPublishDate' => '2026-02-01 09:00:00']);
        $this->assertSame(200, $response->getStatusCode());
        $page = $this->draftPage($this->pageID);
        $this->assertSame('2026-02-01 09:00:00', $page->DesiredPublishDate);
        $this->assertEmpty($page->PublishOnDate);
        $this->assertEmpty($page->PublishJobID);
        $this->assertSame(0, $this->scheduleJobCount());
    }

    public function testMetaCanCarriesScheduleAndCancelSchedule(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}");
        $this->assertSame(200, $response->getStatusCode());
        $can = $this->decode($response)['meta']['can'];
        $this->assertTrue($can['schedule'] ?? null);
        $this->assertTrue($can['cancel-schedule'] ?? null);
    }

    public function testScheduleOnRecordOfAnotherClassIsNotAvailable(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost("framework/members/{$this->editorMemberID()}:schedule", ['publishOn' => '2026-02-01T09:00:00']);
        $this->assertApiError($response, 422, 'action_not_available');
    }

    public function testScheduleSubResourceDoesNotApplyToMember(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("framework/members/{$this->editorMemberID()}/schedule");
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testNeighbourRoutesOfThePageStillAnswer(): void
    {
        $this->actAs('admin');
        $workflow = $this->apiGet("cms/pages/{$this->pageID}/workflow");
        $this->assertSame(200, $workflow->getStatusCode());
        $this->assertSame(['definition' => null, 'instance' => null, 'transitions' => []], $this->decode($workflow));
        $publish = $this->apiPost("cms/pages/{$this->pageID}:publish", new stdClass());
        $this->assertSame(200, $publish->getStatusCode());
        $this->assertTrue($this->isLive($this->pageID));
    }

    private function applyWorkflowDefinition(): void
    {
        $definition = WorkflowDefinition::create(['Title' => 'Approval']);
        $definition->write();
        $page = $this->draftPage($this->pageID);
        $page->WorkflowDefinitionID = $definition->ID;
        $page->write();
    }

    private function draftPage(int $id): ?SiteTree
    {
        return Versioned::get_by_stage(SiteTree::class, Versioned::DRAFT)->byID($id);
    }

    private function isLive(int $id): bool
    {
        return Versioned::get_by_stage(SiteTree::class, Versioned::LIVE)->byID($id) !== null;
    }

    private function runJob(int $id): void
    {
        Versioned::withVersionedMode(function () use ($id): void {
            Versioned::set_stage(Versioned::DRAFT);
            QueuedJobService::singleton()->runJob($id);
        });
    }

    private function scheduleJobCount(): int
    {
        return QueuedJobDescriptor::get()->filter('Implementation', WorkflowPublishTargetJob::class)->count();
    }

    private function editorMemberID(): int
    {
        return Member::get()->filter('Email', 'editor@example.com')->first()->ID;
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
