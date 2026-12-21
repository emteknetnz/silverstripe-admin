<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\ListBatchTest\BatchItem;
use SilverStripe\Admin\Tests\Api\ListBatchTest\BatchItemChild;
use SilverStripe\Admin\Tests\Api\ListBatchTest\BatchNode;
use SilverStripe\Admin\Tests\Api\ListBatchTest\BatchOther;
use SilverStripe\Admin\Tests\Api\ListBatchTest\BatchSingleton;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DB;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;

class ListBatchTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        BatchItem::class,
        BatchItemChild::class,
        BatchOther::class,
        BatchSingleton::class,
        BatchNode::class,
    ];

    private const BASE = 'admin/api/list-batch-test/';

    private const OTHER_ID = 9001;

    /**
     * @var array<string, int>
     */
    private array $ids = [];

    protected function setUp(): void
    {
        parent::setUp();
        $module = 'list-batch-test';
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => BatchItem::class, 'module' => $module, 'name' => 'records'],
            ['class' => BatchOther::class, 'module' => $module, 'name' => 'others'],
            ['class' => BatchSingleton::class, 'module' => $module, 'name' => 'singleton', 'singleton' => true, 'record_method' => 'current'],
            ['class' => BatchNode::class, 'module' => $module, 'name' => 'nodes', 'hierarchy' => true, 'group' => 'ParentID', 'sort' => 'Sort'],
        ]);
        foreach ([[BatchItem::class, 'A'], [BatchItem::class, 'B'], [BatchItem::class, 'C'], [BatchItem::class, 'Hidden'], [BatchItem::class, 'Locked'], [BatchItemChild::class, 'Kid']] as [$class, $title]) {
            $record = $class::create(['Title' => $title]);
            $record->write();
            $this->ids[$title] = $record->ID;
        }
        $other = BatchOther::create(['Title' => 'Other']);
        $other->ID = ListBatchTest::OTHER_ID;
        $other->write(false, true);
    }

    private function send(string $method, string $url, array|object|null $body = null, string $schema = 'list-batch-result'): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, ListBatchTest::BASE . $url, $schema, $body, ['X-SecurityID' => 'jig-token']);
    }

    private function patch(array|object $body): HTTPResponse
    {
        return $this->send('PATCH', 'records', $body);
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

    private function storedTitle(int|string $id): ?string
    {
        return BatchItem::get()->byID($id)?->Title;
    }

    private function fillIDs(string $json): string
    {
        $replace = [];
        foreach ($this->ids as $title => $id) {
            $replace['{' . $title . '}'] = (string) $id;
        }
        return strtr($json, $replace);
    }

    private function assertUnchanged(): void
    {
        foreach (['A', 'B', 'C', 'Hidden', 'Locked', 'Kid'] as $title) {
            $this->assertSame($title, $this->storedTitle($this->ids[$title]));
        }
        $this->assertSame('Other', BatchOther::get()->byID(ListBatchTest::OTHER_ID)->Title);
    }

    public function testListBatchWritesEachItemAndAnswersItsFullRepresentationInRequestOrder(): void
    {
        $this->actAs('editor');
        [$a, $b] = [$this->ids['A'], $this->ids['B']];
        $response = $this->patch(['items' => [['ID' => $b, 'Title' => 'B2'], ['ID' => $a, 'Title' => 'A2']]]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(['errors', 'items'], $keys);
        $this->assertSame([], $body['errors']);
        $this->assertSame([$b, $a], array_column($body['items'], 'ID'));
        $this->assertSame($this->decode($this->send('GET', "records/$b", null, 'record')), $body['items'][0]);
        $this->assertSame($this->decode($this->send('GET', "records/$a", null, 'record')), $body['items'][1]);
        $this->assertSame('B2', $this->storedTitle($b));
        $this->assertSame('A2', $this->storedTitle($a));
    }

    public function testEachFailingItemIsOneErrorWithIndexAndIDInRequestOrder(): void
    {
        $this->actAs('editor');
        $response = $this->patch(['items' => [
            ['ID' => $this->ids['A'], 'Title' => 'A2'],
            ['ID' => 999999, 'Title' => 'x'],
            ['ID' => $this->ids['Hidden'], 'Title' => 'x'],
            ['ID' => ListBatchTest::OTHER_ID, 'Title' => 'x'],
            ['ID' => $this->ids['Locked'], 'Title' => 'x'],
            ['ID' => $this->ids['B'], 'Title' => 'B2', 'Nope' => 'x'],
            ['ID' => $this->ids['C'], 'Title' => 'Invalid'],
        ]]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertCount(1, $body['items']);
        $this->assertSame($this->ids['A'], $body['items'][0]['ID']);
        $actual = [];
        foreach ($body['errors'] as $error) {
            $this->assertSame('error', $error['type']);
            $actual[] = [$error['index'], $error['id'], $error['code'], $error['field'] ?? null];
        }
        $this->assertSame([
            [1, 999999, 'not_found', null],
            [2, $this->ids['Hidden'], 'not_found', null],
            [3, ListBatchTest::OTHER_ID, 'not_found', null],
            [4, $this->ids['Locked'], 'forbidden', null],
            [5, $this->ids['B'], 'field_not_writable', 'Nope'],
            [6, $this->ids['C'], 'validation_failed', 'Title'],
        ], $actual);
        $this->assertSame($body['errors'][0]['value'], $body['errors'][1]['value']);
        $this->assertSame($body['errors'][0]['value'], $body['errors'][2]['value']);
        $this->assertSame('A2', $this->storedTitle($this->ids['A']));
        foreach (['B', 'C', 'Hidden', 'Locked'] as $title) {
            $this->assertSame($title, $this->storedTitle($this->ids[$title]));
        }
        $this->assertSame('Other', BatchOther::get()->byID(ListBatchTest::OTHER_ID)->Title);
    }

    public function testThrowableInOneItemIsOperationFailedAndRollsThatItemBack(): void
    {
        $this->expectProbeLog('error', '/Secret detail 42/');
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->patch(['items' => [['ID' => $this->ids['A'], 'Title' => 'Explode'], ['ID' => $this->ids['B'], 'Title' => 'B2']]]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertCount(1, $body['items']);
        $this->assertSame($this->ids['B'], $body['items'][0]['ID']);
        $this->assertCount(1, $body['errors']);
        $this->assertSame(0, $body['errors'][0]['index']);
        $this->assertSame($this->ids['A'], $body['errors'][0]['id']);
        $this->assertSame('operation_failed', $body['errors'][0]['code']);
        $this->assertStringNotContainsString('Secret detail', $body['errors'][0]['value']);
        $this->assertSame('A', $this->storedTitle($this->ids['A']));
        $this->assertSame('B2', $this->storedTitle($this->ids['B']));
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public static function provideEachItemIsCheckedAgainstItsOwnForm(): array
    {
        return [
            'class' => [
                'role' => 'editor',
                'items' => '[{"ID": {Kid}, "Extra": "x"}, {"ID": {A}, "Extra": "x"}]',
                'written' => ['Kid'],
                'failed' => [1 => 'Extra'],
            ],
            'rights as administrator' => [
                'role' => 'administrator',
                'items' => '[{"ID": {A}, "Code": "x"}]',
                'written' => ['A'],
                'failed' => [],
            ],
            'rights as editor' => [
                'role' => 'editor',
                'items' => '[{"ID": {A}, "Code": "x"}]',
                'written' => [],
                'failed' => [0 => 'Code'],
            ],
        ];
    }

    #[DataProvider('provideEachItemIsCheckedAgainstItsOwnForm')]
    public function testEachItemIsCheckedAgainstItsOwnForm(string $role, string $items, array $written, array $failed): void
    {
        $this->actAs($role);
        $items = json_decode($this->fillIDs($items), true);
        $response = $this->patch(['items' => $items]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(array_map(fn (string $title) => $this->ids[$title], $written), array_column($body['items'], 'ID'));
        $this->assertCount(count($failed), $body['errors']);
        foreach ($body['errors'] as $error) {
            $this->assertArrayHasKey($error['index'], $failed);
            $this->assertSame('field_not_writable', $error['code']);
            $this->assertSame($failed[$error['index']], $error['field']);
        }
        foreach ($items as $index => $item) {
            $field = $failed[$index] ?? (isset($item['Extra']) ? 'Extra' : 'Code');
            $stored = BatchItem::get()->byID($item['ID']);
            if (isset($failed[$index])) {
                $this->assertEmpty($stored->$field);
            } else {
                $this->assertSame('x', $stored->$field);
            }
        }
    }

    public function testIfMatchChecksEachItemsTokenBeforeItsKeysAreChecked(): void
    {
        $this->actAs('editor');
        $tag = $this->send('GET', 'records/' . $this->ids['A'], null, 'record')->getHeader('ETag');
        $response = $this->patch(['items' => [
            ['ID' => $this->ids['A'], 'ifMatch' => $tag, 'Title' => 'A2'],
            ['ID' => $this->ids['B'], 'ifMatch' => '"stale"', 'Title' => 'B2'],
            ['ID' => $this->ids['C'], 'ifMatch' => '*', 'Title' => 'C2'],
            ['ID' => $this->ids['Kid'], 'ifMatch' => '"stale"', 'Nope' => 'x'],
            ['ID' => $this->ids['Locked'], 'ifMatch' => '"stale"', 'Title' => 'x'],
        ]]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame([$this->ids['A'], $this->ids['C']], array_column($body['items'], 'ID'));
        $actual = array_map(fn (array $error) => [$error['index'], $error['id'], $error['code']], $body['errors']);
        $this->assertSame([
            [1, $this->ids['B'], 'edit_conflict'],
            [3, $this->ids['Kid'], 'edit_conflict'],
            [4, $this->ids['Locked'], 'forbidden'],
        ], $actual);
        $this->assertNotContains('field_not_writable', array_column($body['errors'], 'code'));
        $stored = array_map(fn (string $title) => $this->storedTitle($this->ids[$title]), ['A', 'B', 'C', 'Kid', 'Locked']);
        $this->assertSame(['A2', 'B', 'C2', 'Kid', 'Locked'], $stored);
    }

    public function testItemWithNoIfMatchPassesWhenRequireIfMatchIsOn(): void
    {
        Config::modify()->set(ApiController::class, 'require_if_match', true);
        $this->actAs('editor');
        $response = $this->patch(['items' => [['ID' => $this->ids['A'], 'Title' => 'A2']]]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame([$this->ids['A']], array_column($body['items'], 'ID'));
        $this->assertSame([], $body['errors']);
        $this->assertSame('A2', $this->storedTitle($this->ids['A']));
    }

    public static function provideMalformedBodyFailsTheWholeRequest(): array
    {
        $item = static fn (string $id): string => '{"items": [{"ID": ' . $id . ', "Title": "N"}]}';
        $many = array_map(static fn (int $id): array => ['ID' => $id, 'Title' => 'N'], range(1, 101));
        return [
            'other key' => [
                'body' => '{"items": [{"ID": {A}, "Title": "A2"}], "Title": "x"}',
                'code' => 'field_not_writable',
                'field' => 'Title',
            ],
            'other key before items' => [
                'body' => '{"items": [], "Extra": 1}',
                'code' => 'field_not_writable',
                'field' => 'Extra',
            ],
            'no items' => [
                'body' => '{}',
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'null' => [
                'body' => '{"items": null}',
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'not a list' => [
                'body' => '{"items": "x"}',
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'empty' => [
                'body' => '{"items": []}',
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            '101 items' => [
                'body' => json_encode(['items' => $many]),
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'an ID twice' => [
                'body' => '{"items": [{"ID": {A}, "Title": "1"}, {"ID": {A}, "Title": "2"}]}',
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'no ID' => [
                'body' => '{"items": [{"Title": "N"}]}',
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'zero' => [
                'body' => $item('0'),
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'negative' => [
                'body' => $item('-1'),
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'fraction' => [
                'body' => $item('1.5'),
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'text' => [
                'body' => $item('"abc"'),
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'item not an object' => [
                'body' => '{"items": [5]}',
                'code' => 'validation_failed',
                'field' => 'items',
            ],
        ];
    }

    #[DataProvider('provideMalformedBodyFailsTheWholeRequest')]
    public function testMalformedBodyFailsTheWholeRequest(string $body, string $code, string $field): void
    {
        $this->actAs('editor');
        $count = BatchItem::get()->count();
        $response = $this->patch(json_decode($this->fillIDs($body)));
        $this->assertSingleError(422, $code, $response, $field);
        $this->assertSame('A', $this->storedTitle($this->ids['A']));
        $this->assertSame($count, BatchItem::get()->count());
    }

    public function testSudoModeIsCheckedOnceOnTheClassBeforeItemsIsRead(): void
    {
        Config::modify()->set(BatchItem::class, 'require_sudo_mode', true);
        $this->actAs('editor');
        $this->assertSingleError(403, 'sudo_required', $this->patch(['items' => []]));
        $update = ['items' => [['ID' => $this->ids['A'], 'Title' => 'A2']]];
        $this->assertSingleError(403, 'sudo_required', $this->patch($update));
        $this->assertSame('A', $this->storedTitle($this->ids['A']));
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
        $response = $this->patch($update);
        $this->assertStatus(200, $response);
        $this->assertSame('A2', $this->storedTitle($this->ids['A']));
    }

    public function testHierarchyResourceRefusesItsSortKeyAndGroupFieldInAnItem(): void
    {
        $this->actAs('administrator');
        $nodes = [];
        foreach ([1, 2, 3] as $sort) {
            $node = BatchNode::create(['Title' => "N$sort", 'Sort' => $sort]);
            $node->write();
            $nodes[$sort] = $node->ID;
        }
        $response = $this->send('PATCH', 'nodes', ['items' => [
            ['ID' => $nodes[1], 'Sort' => 3],
            ['ID' => $nodes[2], 'ParentID' => $nodes[1]],
            ['ID' => $nodes[3], 'Title' => 'N3b'],
        ]]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertCount(1, $body['items']);
        $this->assertSame($nodes[3], $body['items'][0]['ID']);
        $actual = array_map(fn (array $error) => [$error['index'], $error['code'], $error['field']], $body['errors']);
        $this->assertSame([[0, 'field_not_writable', 'Sort'], [1, 'field_not_writable', 'ParentID']], $actual);
        $this->assertSame('1', (string) BatchNode::get()->byID($nodes[1])->Sort);
        $this->assertSame('0', (string) BatchNode::get()->byID($nodes[2])->ParentID);
        $this->assertSame('N3b', BatchNode::get()->byID($nodes[3])->Title);
    }

    public function testSingletonKeepsPatchOnItsPathAsItsRecordWrite(): void
    {
        $this->actAs('administrator');
        $before = BatchSingleton::current()->Title;
        $response = $this->send('PATCH', 'singleton', ['items' => [['ID' => 1, 'Title' => 'x']]], 'record');
        $this->assertSingleError(422, 'field_not_writable', $response, 'items');
        $this->assertSame($before, BatchSingleton::get()->first()->Title);
        $response = $this->send('PATCH', 'singleton', ['Title' => 'Single'], 'record');
        $this->assertStatus(200, $response);
        $this->assertSame('Single', $this->decode($response)['Title']);
    }

    public static function provideListBatchNeedsALoginAndTheToken(): array
    {
        return [
            'anonymous' => [
                'role' => 'anonymous',
                'withToken' => true,
                'status' => 401,
                'code' => 'unauthenticated',
            ],
            'no token' => [
                'role' => 'editor',
                'withToken' => false,
                'status' => 403,
                'code' => 'invalid_csrf_token',
            ],
        ];
    }

    #[DataProvider('provideListBatchNeedsALoginAndTheToken')]
    public function testListBatchNeedsALoginAndTheToken(string $role, bool $withToken, int $status, string $code): void
    {
        $this->actAs($role);
        $body = ['items' => [['ID' => $this->ids['A'], 'Title' => 'A2']]];
        $response = $withToken ? $this->patch($body) : $this->apiRequest('PATCH', ListBatchTest::BASE . 'records', 'list-batch-result', $body);
        $this->assertSingleError($status, $code, $response);
        $this->assertSame('A', $this->storedTitle($this->ids['A']));
    }
}
