<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\LiveTableGuardTest\LiveGuardRecord;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DB;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Versioned\Versioned;

class LiveTableGuardTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        LiveGuardRecord::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => LiveGuardRecord::class, 'module' => 'live-guard-test', 'name' => 'records'],
        ]);
    }

    private function createPublished(): LiveGuardRecord
    {
        $record = LiveGuardRecord::create(['Title' => 'Published']);
        $record->write();
        $record->publishSingle();
        return $record;
    }

    private function send(string $method, string $url, array|object|null $body = null): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, $url, 'record', $body, ['X-SecurityID' => 'jig-token']);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function assertServerError(HTTPResponse $response): array
    {
        $this->assertStatus(500, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('server_error', $errors[0]['code']);
        return $errors[0];
    }

    private function liveTitle(int|string $id): ?string
    {
        return Versioned::get_by_stage(LiveGuardRecord::class, Versioned::LIVE)->byID($id)?->Title;
    }

    private function draftTitle(int|string $id): ?string
    {
        return Versioned::get_by_stage(LiveGuardRecord::class, Versioned::DRAFT)->byID($id)?->Title;
    }

    public function testPatchWhoseWriteChangesTheLiveTableAnswers500AndRollsBack(): void
    {
        $published = $this->createPublished();
        $this->expectProbeLog('error', '/LiveGuardRecord_Live/');
        $depth = DB::get_conn()->transactionDepth();
        $this->actAs('editor');
        $url = "admin/api/live-guard-test/records/$published->ID";
        $response = $this->send('PATCH', $url, ['Title' => 'Touch live']);
        $error = $this->assertServerError($response);
        $this->assertStringNotContainsString('_Live', $error['value']);
        $this->assertStringNotContainsString('LiveGuardRecord', $error['value']);
        $this->assertSame('Published', $this->draftTitle($published->ID));
        $this->assertSame('Published', $this->liveTitle($published->ID));
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
        $logged = array_filter(Probe::collected(), static function (array $line): bool {
            $text = ($line['type'] ?? '') === 'exception'
                ? ($line['class'] ?? '') . ': ' . ($line['message'] ?? '')
                : (string) ($line['message'] ?? '');
            return ($line['level'] ?? '') === 'error' && str_contains($text, 'LiveGuardRecord_Live');
        });
        $this->assertNotEmpty($logged);
        $this->assertStatus(200, $this->send('PATCH', $url, ['Title' => 'After']));
        $this->assertSame('After', $this->draftTitle($published->ID));
        $this->assertSame('Published', $this->liveTitle($published->ID));
    }

    public function testCreateWhoseWriteChangesTheLiveTableAnswers500AndCreatesNothing(): void
    {
        $published = $this->createPublished();
        $this->expectProbeLog('error', '/LiveGuardRecord_Live/');
        $this->actAs('editor');
        $response = $this->send('POST', 'admin/api/live-guard-test/records', ['Title' => 'Touch live']);
        $this->assertServerError($response);
        $this->assertSame(1, Versioned::get_by_stage(LiveGuardRecord::class, Versioned::DRAFT)->count());
        $this->assertSame('Published', $this->liveTitle($published->ID));
    }

    public function testDeleteWhoseDeleteChangesTheLiveTableAnswers500AndKeepsTheRecord(): void
    {
        $published = $this->createPublished();
        $draftOnly = LiveGuardRecord::create(['Title' => 'Delete touches live']);
        $draftOnly->write();
        $this->expectProbeLog('error', '/LiveGuardRecord_Live/');
        $this->actAs('editor');
        $response = $this->send('DELETE', "admin/api/live-guard-test/records/$draftOnly->ID");
        $this->assertServerError($response);
        $this->assertSame('Delete touches live', $this->draftTitle($draftOnly->ID));
        $this->assertSame('Published', $this->liveTitle($published->ID));
    }

    public function testDraftPatchOfPublishedRecordThatLeavesTheLiveTableAlonePasses(): void
    {
        $published = $this->createPublished();
        $this->actAs('editor');
        $response = $this->send('PATCH', "admin/api/live-guard-test/records/$published->ID", ['Title' => 'Draft edit']);
        $this->assertStatus(200, $response);
        $this->assertSame('Draft edit', $this->decode($response)['Title']);
        $this->assertSame('Draft edit', $this->draftTitle($published->ID));
        $this->assertSame('Published', $this->liveTitle($published->ID));
    }

    public function testDraftDeleteOfPublishedRecordPassesAndLeavesTheLiveRow(): void
    {
        $published = $this->createPublished();
        $this->actAs('editor');
        $response = $this->send('DELETE', "admin/api/live-guard-test/records/$published->ID");
        $this->assertStatus(204, $response);
        $this->assertNull($this->draftTitle($published->ID));
        $this->assertSame('Published', $this->liveTitle($published->ID));
    }
}
