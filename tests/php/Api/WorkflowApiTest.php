<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Versioned\Versioned;
use stdClass;
use Symbiote\AdvancedWorkflow\Actions\AssignUsersToWorkflowAction;
use Symbiote\AdvancedWorkflow\Actions\CancelWorkflowAction;
use Symbiote\AdvancedWorkflow\Actions\PublishItemWorkflowAction;
use Symbiote\AdvancedWorkflow\Actions\SimpleApprovalWorkflowAction;
use Symbiote\AdvancedWorkflow\DataObjects\WorkflowAction;
use Symbiote\AdvancedWorkflow\DataObjects\WorkflowActionInstance;
use Symbiote\AdvancedWorkflow\DataObjects\WorkflowDefinition;
use Symbiote\AdvancedWorkflow\DataObjects\WorkflowInstance;
use Symbiote\AdvancedWorkflow\DataObjects\WorkflowTransition;

class WorkflowApiTest extends ApiTestCase
{
    private int $definitionID = 0;

    private int $approvalID = 0;

    private int $submitID = 0;

    private int $approveID = 0;

    private int $rejectID = 0;

    private int $workflowPageID = 0;

    private int $plainPageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $editorGroup = Group::get()->filter('Title', 'api-editor')->first();
        $definition = WorkflowDefinition::create(['Title' => 'Two-step approval']);
        $definition->write();
        $this->definitionID = $definition->ID;
        $apply = AssignUsersToWorkflowAction::create(['Title' => 'Apply', 'WorkflowDefID' => $definition->ID]);
        $apply->write();
        $apply->Groups()->add($editorGroup);
        $approval = SimpleApprovalWorkflowAction::create([
            'Title' => 'Approval',
            'WorkflowDefID' => $definition->ID,
            'AllowCommenting' => 1,
        ]);
        $approval->write();
        $this->approvalID = $approval->ID;
        $publish = PublishItemWorkflowAction::create(['Title' => 'Publish', 'WorkflowDefID' => $definition->ID]);
        $publish->write();
        $reject = CancelWorkflowAction::create(['Title' => 'Reject', 'WorkflowDefID' => $definition->ID]);
        $reject->write();
        $this->submitID = $this->createTransition('Submit', $apply->ID, $approval->ID);
        $this->approveID = $this->createTransition('Approve', $approval->ID, $publish->ID);
        $this->rejectID = $this->createTransition('Reject', $approval->ID, $reject->ID);
        $workflowPage = Page::create([
            'Title' => 'Workflow page',
            'URLSegment' => 'workflow-page',
            'WorkflowDefinitionID' => $definition->ID,
        ]);
        $workflowPage->write();
        $this->workflowPageID = $workflowPage->ID;
        $plainPage = Page::create(['Title' => 'Plain page', 'URLSegment' => 'plain-page']);
        $plainPage->write();
        $this->plainPageID = $plainPage->ID;
    }

    public function testAdminStartsWorkflowAndItPausesAtApproval(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->workflowPageID}:workflow-start", new stdClass());
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->workflowPageID, $this->decode($response)['ID']);
        $instance = $this->findInstance();
        $this->assertNotNull($instance);
        $this->assertSame('Paused', $instance->WorkflowStatus);
        $this->assertSame($this->approvalID, (int) $instance->CurrentAction()->BaseActionID);
        $this->assertFalse($this->isLive($this->workflowPageID));
    }

    public function testWorkflowStateListsApproveAndRejectWhilePaused(): void
    {
        $this->startWorkflow();
        $response = $this->apiGet("cms/pages/{$this->workflowPageID}/workflow");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['ID' => $this->definitionID, 'Title' => 'Two-step approval'], $body['definition']);
        $this->assertSame($this->findInstance()->ID, $body['instance']['ID']);
        $this->assertSame('Paused', $body['instance']['WorkflowStatus']);
        $this->assertSame(['Title' => 'Approval', 'AllowCommenting' => true], $body['instance']['currentAction']);
        $this->assertCount(2, $body['transitions']);
        $this->assertEqualsCanonicalizing(
            [['ID' => $this->approveID, 'Title' => 'Approve'], ['ID' => $this->rejectID, 'Title' => 'Reject']],
            $body['transitions']
        );
    }

    public function testPageWithNoWorkflowHasNullDefinitionAndInstance(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->plainPageID}/workflow");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['definition' => null, 'instance' => null, 'transitions' => []], $this->decode($response));
    }

    public function testPageWithDefinitionButNoRunningWorkflowHasNullInstance(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->workflowPageID}/workflow");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(
            [
                'definition' => ['ID' => $this->definitionID, 'Title' => 'Two-step approval'],
                'instance' => null,
                'transitions' => [],
            ],
            $this->decode($response)
        );
    }

    public function testAdminApprovesPublishesPageAndCompletesWorkflow(): void
    {
        $this->startWorkflow();
        $instanceID = $this->findInstance()->ID;
        $response = $this->apiPost(
            "cms/pages/{$this->workflowPageID}:workflow-transition",
            ['transition' => $this->approveID]
        );
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->workflowPageID, $this->decode($response)['ID']);
        $this->assertTrue($this->isLive($this->workflowPageID));
        $this->assertSame('Complete', WorkflowInstance::get()->byID($instanceID)->WorkflowStatus);
        $state = $this->decode($this->apiGet("cms/pages/{$this->workflowPageID}/workflow"));
        $this->assertNull($state['instance']);
        $this->assertSame([], $state['transitions']);
    }

    public function testAssignedEditorRejectsWithCommentStoredOnActionInstance(): void
    {
        $this->startWorkflow();
        $instanceID = $this->findInstance()->ID;
        $this->actAs('editor');
        $response = $this->apiPost(
            "cms/pages/{$this->workflowPageID}:workflow-transition",
            ['transition' => $this->rejectID, 'comment' => 'Needs work']
        );
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Needs work', $this->approvalActionInstance($instanceID)->Comment);
        $this->assertSame('Complete', WorkflowInstance::get()->byID($instanceID)->WorkflowStatus);
        $this->assertFalse($this->isLive($this->workflowPageID));
    }

    public function testUnassignedViewerCannotRunTransition(): void
    {
        $this->startWorkflow();
        $this->actAs('viewer');
        $response = $this->apiPost(
            "cms/pages/{$this->workflowPageID}:workflow-transition",
            ['transition' => $this->approveID]
        );
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertStillPausedAtApproval();
        $this->assertFalse($this->isLive($this->workflowPageID));
    }

    public function testTransitionOfAnotherStepIsNotAvailable(): void
    {
        $this->startWorkflow();
        $response = $this->apiPost(
            "cms/pages/{$this->workflowPageID}:workflow-transition",
            ['transition' => $this->submitID]
        );
        $this->assertApiError($response, 422, 'transition_not_available', 'transition');
        $this->assertStillPausedAtApproval();
        $this->assertFalse($this->isLive($this->workflowPageID));
    }

    public function testMissingTransitionIsNotAvailable(): void
    {
        $this->startWorkflow();
        $response = $this->apiPost("cms/pages/{$this->workflowPageID}:workflow-transition", new stdClass());
        $this->assertApiError($response, 422, 'transition_not_available', 'transition');
        $this->assertStillPausedAtApproval();
    }

    public function testCommentIsRefusedWhereStepDoesNotAllowCommenting(): void
    {
        $this->startWorkflow();
        $approval = WorkflowAction::get()->byID($this->approvalID);
        $approval->AllowCommenting = 0;
        $approval->write();
        $instanceID = $this->findInstance()->ID;
        $response = $this->apiPost(
            "cms/pages/{$this->workflowPageID}:workflow-transition",
            ['transition' => $this->approveID, 'comment' => 'Should not save']
        );
        $this->assertApiError($response, 422, 'field_not_writable', 'comment');
        $this->assertEmpty($this->approvalActionInstance($instanceID)->Comment);
        $this->assertSame('Paused', $this->findInstance()->WorkflowStatus);
        $this->assertFalse($this->isLive($this->workflowPageID));
    }

    public function testSecondStartWhileWorkflowRunsIsRefused(): void
    {
        $this->startWorkflow();
        $response = $this->apiPost("cms/pages/{$this->workflowPageID}:workflow-start", new stdClass());
        $this->assertApiError($response, 422, 'workflow_running');
        $count = WorkflowInstance::get()->filter(['TargetID' => $this->workflowPageID])->count();
        $this->assertSame(1, $count);
    }

    public function testDefinitionTakesPublishingAwayFromEditor(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->workflowPageID}:publish", new stdClass());
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertFalse($this->isLive($this->workflowPageID));
        $workflowBody = $this->decode($this->apiGet("cms/pages/{$this->workflowPageID}"));
        $this->assertFalse($workflowBody['meta']['can']['publish']);
        $plainBody = $this->decode($this->apiGet("cms/pages/{$this->plainPageID}"));
        $this->assertTrue($plainBody['meta']['can']['publish']);
    }

    public function testMetaCanCarriesTheTwoWorkflowActions(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->workflowPageID}");
        $this->assertSame(200, $response->getStatusCode());
        $can = $this->decode($response)['meta']['can'];
        $this->assertTrue($can['workflow-start'] ?? null);
        $this->assertFalse($can['workflow-transition'] ?? null);
    }

    public function testWorkflowStartOnRecordOfAnotherClassIsNotAvailable(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPost("framework/members/{$this->editorMemberID()}:workflow-start", new stdClass());
        $this->assertApiError($response, 422, 'action_not_available');
    }

    public function testWorkflowSubResourceDoesNotApplyToMember(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("framework/members/{$this->editorMemberID()}/workflow");
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testAnchorsSubResourceStillAnswers(): void
    {
        $page = Page::get()->byID($this->workflowPageID);
        $page->Content = '<p id="intro">Hi</p>';
        $page->write();
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->workflowPageID}/anchors");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['intro'], $this->decode($response)['items']);
    }

    public function testScheduleWithoutEmbargoExtensionIsNotAvailable(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->plainPageID}:schedule", ['publishOn' => '2026-02-01T09:00:00']);
        $this->assertApiError($response, 422, 'action_not_available');
        $this->assertApiError($this->apiGet("cms/pages/{$this->plainPageID}/schedule"), 404, 'not_found');
    }

    private function createTransition(string $title, int $actionID, int $nextActionID): int
    {
        $transition = WorkflowTransition::create([
            'Title' => $title,
            'ActionID' => $actionID,
            'NextActionID' => $nextActionID,
        ]);
        $transition->write();
        return $transition->ID;
    }

    private function startWorkflow(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->workflowPageID}:workflow-start", new stdClass());
        $this->assertSame(200, $response->getStatusCode());
    }

    private function findInstance(): ?WorkflowInstance
    {
        return WorkflowInstance::get()->filter(['TargetID' => $this->workflowPageID])->first();
    }

    private function isLive(int $id): bool
    {
        return Versioned::get_by_stage(SiteTree::class, Versioned::LIVE)->byID($id) !== null;
    }

    private function approvalActionInstance(int $instanceID): ?WorkflowActionInstance
    {
        return WorkflowActionInstance::get()
            ->filter(['WorkflowID' => $instanceID, 'BaseActionID' => $this->approvalID])
            ->first();
    }

    private function assertStillPausedAtApproval(): void
    {
        $instance = $this->findInstance();
        $this->assertSame('Paused', $instance->WorkflowStatus);
        $this->assertSame($this->approvalID, (int) $instance->CurrentAction()->BaseActionID);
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
