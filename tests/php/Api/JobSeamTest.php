<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Admin\Api\JobQueue;
use SilverStripe\Admin\Api\JobRunner;
use SilverStripe\Admin\Tests\Api\JobSeamTest\EchoWork;
use SilverStripe\Admin\Tests\Api\JobSeamTest\TestJobQueue;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Security\Security;

class JobSeamTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected function setUp(): void
    {
        parent::setUp();
        EchoWork::$runs = 0;
        TestJobQueue::$calls = [];
    }

    public function testWithNoJobQueueBoundTheWorkRunsInTheRequestAndItsArrayComesBack(): void
    {
        $this->actAs('editor');
        $member = Security::getCurrentUser();
        $result = JobRunner::create()->queueOrRun(EchoWork::class, ['value' => 'x'], $member);
        $this->assertSame([
            'echo' => 'x',
            'member' => 'jig-editor@example.com',
            'target' => '/admin/api/framework/members/' . $member->ID,
        ], $result);
        $this->assertSame(1, EchoWork::$runs);
        $this->assertSame([], TestJobQueue::$calls);
    }

    public function testWithAJobQueueBoundItsResponseComesBackAndTheWorkDoesNotRun(): void
    {
        $this->actAs('editor');
        $member = Security::getCurrentUser();
        Injector::inst()->registerService(new TestJobQueue(), JobQueue::class);
        $response = JobRunner::create()->queueOrRun(EchoWork::class, ['value' => 'x'], $member);
        $this->assertInstanceOf(HTTPResponse::class, $response);
        $this->assertSame(202, $response->getStatusCode());
        $this->assertSame('/admin/api/admin/jobs/7', $response->getHeader('Location'));
        $this->assertMatchesContract((string) $response->getBody(), 'job');
        $this->assertSame(0, EchoWork::$runs);
        $this->assertSame([[EchoWork::class, ['value' => 'x'], $member->ID]], TestJobQueue::$calls);
    }

    public function testThereIsNoAdminJobsRoute(): void
    {
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/admin/jobs/1', 'job');
        $this->assertStatus(404, $response);
        $errors = json_decode((string) $response->getBody(), true)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('not_found', $errors[0]['code']);
    }
}
