<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\BatchOperationTest\BatchChild;
use SilverStripe\Admin\Tests\Api\BatchOperationTest\BatchRecord;
use SilverStripe\Admin\Tests\Api\BatchOperationTest\CheckHandler;
use SilverStripe\Admin\Tests\Api\BatchOperationTest\FailHandler;
use SilverStripe\Admin\Tests\Api\BatchOperationTest\KeysHandler;
use SilverStripe\Admin\Tests\Api\BatchOperationTest\PublishHandler;
use SilverStripe\Admin\Tests\Api\BatchOperationTest\RemoveHandler;
use SilverStripe\Admin\Tests\Api\BatchOperationTest\RetitleHandler;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DB;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;
use SilverStripe\Versioned\Versioned;

class BatchOperationTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        BatchRecord::class,
        BatchChild::class,
    ];

    private const BASE = 'admin/api/batch-test/';

    /**
     * @var array<string, int>
     */
    private array $ids = [];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => BatchRecord::class, 'module' => 'batch-test', 'name' => 'records'],
        ]);
        Config::modify()->set(OperationRegistry::class, 'operations', [
            ['name' => 'retitle', 'classes' => [BatchRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'fields' => ['Title']],
            ['name' => 'keys', 'classes' => [BatchRecord::class], 'can' => 'canEdit', 'handler' => KeysHandler::class],
            ['name' => 'stamp', 'classes' => [BatchRecord::class], 'can' => 'canStamp', 'handler' => RetitleHandler::class],
            ['name' => 'lock', 'classes' => [BatchRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'fields' => ['Locked']],
            ['name' => 'remove', 'classes' => [BatchRecord::class], 'can' => 'canDelete', 'handler' => RemoveHandler::class],
            ['name' => 'check', 'classes' => [BatchRecord::class], 'can' => 'canEdit', 'handler' => CheckHandler::class],
            ['name' => 'fail', 'classes' => [BatchRecord::class], 'can' => 'canEdit', 'handler' => FailHandler::class],
            ['name' => 'publish-unflagged', 'classes' => [BatchRecord::class], 'can' => 'canEdit', 'handler' => PublishHandler::class],
            ['name' => 'publish', 'classes' => [BatchRecord::class], 'can' => 'canEdit', 'handler' => PublishHandler::class, 'writes_live' => true],
            ['name' => 'child-only', 'classes' => [BatchChild::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class],
        ]);
        foreach ([[BatchRecord::class, 'First'], [BatchRecord::class, 'Second'], [BatchChild::class, 'Child'], [BatchRecord::class, 'Hidden']] as [$class, $title]) {
            $record = $class::create(['Title' => $title]);
            $record->write();
            $this->ids[$title] = $record->ID;
        }
    }

    private function send(
        string $url,
        array|object|null $body,
        string $schema = 'batch-operation-result',
        bool $writesLive = false
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest('POST', BatchOperationTest::BASE . $url, $schema, $body, ['X-SecurityID' => 'jig-token'], null, $writesLive);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response, ?string $field = null): void
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        if ($field === null) {
            $this->assertArrayNotHasKey('field', $errors[0]);
        } else {
            $this->assertSame($field, $errors[0]['field']);
        }
    }

    private function draftTitle(int|string $id): ?string
    {
        return Versioned::get_by_stage(BatchRecord::class, Versioned::DRAFT)->byID($id)?->Title;
    }

    private function assertTitlesUnchanged(): void
    {
        foreach (['First', 'Second', 'Hidden'] as $title) {
            $this->assertSame($title, $this->draftTitle($this->ids[$title]));
        }
    }

    private function sortedIDs(array $rows, string $key): array
    {
        $ids = array_column($rows, $key);
        sort($ids);
        return $ids;
    }

    public function testBatchRunsTheOperationOnEachRecordAndAnswersItsLightItems(): void
    {
        $this->actAs('editor');
        $ids = [$this->ids['First'], $this->ids['Second']];
        $response = $this->send('records:retitle', ['ids' => $ids, 'Title' => 'Renamed']);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(['errors', 'items', 'removed'], $keys);
        $this->assertSame($ids, $this->sortedIDs($body['items'], 'ID'));
        $this->assertSame([], $body['removed']);
        $this->assertSame([], $body['errors']);
        foreach ($body['items'] as $item) {
            $this->assertSame('Renamed', $item['Title']);
            $this->assertSame(['self'], array_keys($item['links']));
            $this->assertStringEndsWith('admin/api/batch-test/records/' . $item['ID'], $item['links']['self']);
        }
        foreach ($ids as $id) {
            $this->assertSame('Renamed', $this->draftTitle($id));
        }
    }

    public function testHandlerGetsTheBodyWithoutIds(): void
    {
        $this->actAs('editor');
        $response = $this->send('records:keys', ['ids' => [$this->ids['First']], 'note' => 'x', 'Title' => 'y']);
        $this->assertStatus(200, $response);
        $this->assertSame('Title,note', $this->draftTitle($this->ids['First']));
    }

    public function testRecordTheOperationRemovesIsInRemoved(): void
    {
        $this->actAs('editor');
        $ids = [$this->ids['First'], $this->ids['Second']];
        $response = $this->send('records:remove', ['ids' => $ids]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame($ids, $this->sortedIDs([['ID' => $body['removed'][0]], ['ID' => $body['removed'][1]]], 'ID'));
        $this->assertCount(2, $body['removed']);
        $this->assertSame([], $body['items']);
        $this->assertSame([], $body['errors']);
        foreach ($ids as $id) {
            $this->assertNull(BatchRecord::get()->byID($id));
        }
    }

    public function testEachFailingRecordIsOneErrorItemAndEveryIDIsInExactlyOneList(): void
    {
        $this->actAs('editor');
        $ids = [$this->ids['Child'], $this->ids['First'], 999999, $this->ids['Hidden']];
        $response = $this->send('records:child-only', ['ids' => $ids, 'Title' => 'Kid']);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertCount(1, $body['items']);
        $this->assertSame($this->ids['Child'], $body['items'][0]['ID']);
        $this->assertSame('Kid', $body['items'][0]['Title']);
        $this->assertSame([], $body['removed']);
        $this->assertCount(3, $body['errors']);
        $codes = [];
        $values = [];
        foreach ($body['errors'] as $error) {
            $this->assertSame('error', $error['type']);
            $this->assertIsInt($error['id']);
            $codes[$error['id']] = $error['code'];
            $values[$error['id']] = $error['value'];
        }
        $this->assertSame([
            $this->ids['First'] => 'operation_not_available',
            999999 => 'not_found',
            $this->ids['Hidden'] => 'not_found',
        ], $codes);
        $this->assertSame($values[999999], $values[$this->ids['Hidden']]);
        $listed = array_merge(array_column($body['items'], 'ID'), $body['removed'], array_column($body['errors'], 'id'));
        sort($listed);
        sort($ids);
        $this->assertSame($ids, $listed);
        $this->assertSame('First', $this->draftTitle($this->ids['First']));
        $this->assertSame('Hidden', $this->draftTitle($this->ids['Hidden']));
    }

    public static function provideForbiddenRecordsAnswer200WithEmptyLists(): array
    {
        return [
            'can fails' => [
                'role' => 'editor',
                'operation' => 'stamp',
            ],
            'declared field' => [
                'role' => 'administrator',
                'operation' => 'lock',
            ],
        ];
    }

    #[DataProvider('provideForbiddenRecordsAnswer200WithEmptyLists')]
    public function testForbiddenRecordsAnswer200WithEmptyLists(string $role, string $operation): void
    {
        $this->actAs($role);
        $ids = [$this->ids['First'], $this->ids['Second']];
        $response = $this->send("records:$operation", ['ids' => $ids, 'Title' => 'Nope']);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame([], $body['items']);
        $this->assertSame([], $body['removed']);
        $this->assertCount(2, $body['errors']);
        foreach ($body['errors'] as $error) {
            $this->assertSame('forbidden', $error['code']);
        }
        $this->assertSame($ids, $this->sortedIDs($body['errors'], 'id'));
        $this->assertTitlesUnchanged();
    }

    public function testValidationExceptionFailsItsRecordAloneAndRollsThatRecordBack(): void
    {
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('records:check', ['ids' => [$this->ids['First'], $this->ids['Second']]]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertCount(1, $body['items']);
        $this->assertSame($this->ids['First'], $body['items'][0]['ID']);
        $this->assertSame('Half done', $body['items'][0]['Title']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame($this->ids['Second'], $body['errors'][0]['id']);
        $this->assertSame('validation_failed', $body['errors'][0]['code']);
        $this->assertSame('The title is taken.', $body['errors'][0]['value']);
        $this->assertSame('Half done', $this->draftTitle($this->ids['First']));
        $this->assertSame('Second', $this->draftTitle($this->ids['Second']));
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public static function provideThrowableFailsItsRecordAsOperationFailed(): array
    {
        return [
            'exception' => [
                'kind' => 'exception',
            ],
            'php error' => [
                'kind' => 'error',
            ],
        ];
    }

    #[DataProvider('provideThrowableFailsItsRecordAsOperationFailed')]
    public function testThrowableFailsItsRecordAsOperationFailed(string $kind): void
    {
        $this->expectProbeLog('error', '/Secret detail 42/');
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('records:fail', ['ids' => [$this->ids['First'], $this->ids['Second']], 'kind' => $kind]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertCount(1, $body['items']);
        $this->assertSame($this->ids['First'], $body['items'][0]['ID']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame($this->ids['Second'], $body['errors'][0]['id']);
        $this->assertSame('operation_failed', $body['errors'][0]['code']);
        $this->assertStringNotContainsString('Secret detail', $body['errors'][0]['value']);
        $this->assertSame('Half done', $this->draftTitle($this->ids['First']));
        $this->assertSame('Second', $this->draftTitle($this->ids['Second']));
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public function testLiveTableCheckRunsPerRecord(): void
    {
        $this->expectProbeLog('error', '/BatchRecord_Live/');
        $this->actAs('editor');
        $first = $this->ids['First'];
        $unflagged = $this->send('records:publish-unflagged', ['ids' => [$first]]);
        $this->assertStatus(200, $unflagged);
        $body = $this->decode($unflagged);
        $this->assertSame([], $body['items']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame($first, $body['errors'][0]['id']);
        $this->assertSame('operation_failed', $body['errors'][0]['code']);
        $this->assertNull(Versioned::get_by_stage(BatchRecord::class, Versioned::LIVE)->byID($first));
        $ids = [$first, $this->ids['Second']];
        $flagged = $this->send('records:publish', ['ids' => $ids], 'batch-operation-result', true);
        $this->assertStatus(200, $flagged);
        $items = $this->decode($flagged)['items'];
        $this->assertCount(2, $items);
        foreach ($items as $item) {
            $this->assertSame('published', $item['meta']['status']);
        }
        foreach ($ids as $id) {
            $this->assertNotNull(Versioned::get_by_stage(BatchRecord::class, Versioned::LIVE)->byID($id));
        }
    }

    public static function provideMalformedIdsFailTheWholeRequest(): array
    {
        return [
            'missing' => ['body' => '{"Title": "x"}'],
            'null' => ['body' => '{"ids": null}'],
            'not a list' => ['body' => '{"ids": "x"}'],
            'empty' => ['body' => '{"ids": []}'],
            '101 ids' => ['body' => json_encode(['ids' => range(1, 101)])],
            'an ID twice' => ['body' => '{"ids": [{First}, {First}]}'],
            'zero' => ['body' => '{"ids": [0]}'],
            'negative' => ['body' => '{"ids": [-1]}'],
            'fraction' => ['body' => '{"ids": [1.5]}'],
            'text' => ['body' => '{"ids": ["abc"]}'],
        ];
    }

    #[DataProvider('provideMalformedIdsFailTheWholeRequest')]
    public function testMalformedIdsFailTheWholeRequest(string $body): void
    {
        $this->actAs('editor');
        $body = json_decode(str_replace('{First}', (string) $this->ids['First'], $body));
        $response = $this->send('records:retitle', $body);
        $this->assertSingleError(422, 'validation_failed', $response, 'ids');
        $this->assertTitlesUnchanged();
    }

    public function testBodyThatIsNotAJSONObjectIs400(): void
    {
        $this->actAs('editor');
        $response = $this->send('records:retitle', []);
        $this->assertSingleError(400, 'invalid_json', $response);
        $this->assertTitlesUnchanged();
    }

    public function testSudoModeNeededAndInactiveFailsTheWholeRequestBeforeAnyRecordRuns(): void
    {
        Config::modify()->set(BatchRecord::class, 'require_sudo_mode', true);
        $this->actAs('editor');
        $ids = [$this->ids['First'], $this->ids['Second']];
        $response = $this->send('records:retitle', ['ids' => $ids, 'Title' => 'Sudo']);
        $this->assertSingleError(403, 'sudo_required', $response);
        $this->assertTitlesUnchanged();
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
        $response = $this->send('records:retitle', ['ids' => $ids, 'Title' => 'Sudo']);
        $this->assertStatus(200, $response);
        $this->assertCount(2, $this->decode($response)['items']);
        foreach ($ids as $id) {
            $this->assertSame('Sudo', $this->draftTitle($id));
        }
    }

    public static function provideMalformedRequestFailsTheWholeRequest(): array
    {
        return [
            'unknown operation' => [
                'role' => 'editor',
                'operation' => 'nope',
                'withToken' => true,
                'status' => 404,
                'code' => 'not_found',
            ],
            'anonymous' => [
                'role' => 'anonymous',
                'operation' => 'retitle',
                'withToken' => true,
                'status' => 401,
                'code' => 'unauthenticated',
            ],
            'no token' => [
                'role' => 'editor',
                'operation' => 'retitle',
                'withToken' => false,
                'status' => 403,
                'code' => 'invalid_csrf_token',
            ],
        ];
    }

    #[DataProvider('provideMalformedRequestFailsTheWholeRequest')]
    public function testMalformedRequestFailsTheWholeRequest(string $role, string $operation, bool $withToken, int $status, string $code): void
    {
        $this->actAs($role);
        $body = ['ids' => [$this->ids['First']], 'Title' => 'Nope'];
        $url = "records:$operation";
        $response = $withToken ? $this->send($url, $body) : $this->apiRequest('POST', BatchOperationTest::BASE . $url, 'batch-operation-result', $body);
        $this->assertSingleError($status, $code, $response);
        $this->assertTitlesUnchanged();
    }
}
