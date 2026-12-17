<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ActionRegistry;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\ActionChild;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\ActionOther;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\ActionRecord;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\CopyHandler;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\FailHandler;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\InvalidHandler;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\LinkHandler;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\PublishHandler;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\RemoveHandler;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\RetitleHandler;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\TallyFailHandler;
use SilverStripe\Admin\Tests\Api\ActionCoreTest\TallyHandler;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;
use SilverStripe\Versioned\Versioned;
use stdClass;

class ActionCoreTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        ActionRecord::class,
        ActionChild::class,
        ActionOther::class,
    ];

    private const BASE = 'admin/api/action-test/';

    private const RECORD_FLAGS = [
        'copy',
        'delete',
        'edit',
        'fail',
        'link',
        'lock',
        'publish',
        'publish-unflagged',
        'reject',
        'remove',
        'retitle',
        'stamp',
        'touch',
    ];

    private array $ids = [];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => ActionRecord::class, 'module' => 'action-test', 'name' => 'records'],
            ['class' => ActionOther::class, 'module' => 'action-test', 'name' => 'others'],
        ]);
        Config::modify()->set(ActionRegistry::class, 'actions', [
            ['name' => 'retitle', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'fields' => ['Title']],
            ['name' => 'stamp', 'classes' => [ActionRecord::class], 'can' => 'canStamp', 'handler' => RetitleHandler::class],
            ['name' => 'link', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => LinkHandler::class],
            ['name' => 'copy', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => CopyHandler::class],
            ['name' => 'remove', 'classes' => [ActionRecord::class], 'can' => 'canDelete', 'handler' => RemoveHandler::class],
            ['name' => 'reject', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => InvalidHandler::class],
            ['name' => 'fail', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => FailHandler::class],
            ['name' => 'lock', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'fields' => ['Locked']],
            ['name' => 'publish-unflagged', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => PublishHandler::class],
            ['name' => 'publish', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => PublishHandler::class, 'writes_live' => true],
            ['name' => 'touch', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class],
            ['name' => 'touch', 'classes' => [ActionOther::class], 'can' => 'canEdit', 'handler' => LinkHandler::class],
            ['name' => 'tally', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => TallyHandler::class, 'collection' => true, 'needs_body' => false],
            ['name' => 'tally-fail', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => TallyFailHandler::class, 'collection' => true],
            ['name' => 'child-tally', 'classes' => [ActionChild::class], 'can' => 'canEdit', 'handler' => TallyHandler::class, 'collection' => true],
        ]);
        foreach ([[ActionRecord::class, 'First'], [ActionRecord::class, 'Second'], [ActionChild::class, 'Child'], [ActionOther::class, 'Other']] as [$class, $title]) {
            $record = $class::create(['Title' => $title]);
            $record->write();
            $this->ids[$title] = $record->ID;
        }
    }

    private function send(
        string $method,
        string $url,
        array|object|null $body = null,
        string $schema = 'record',
        array $headers = [],
        bool $writesLive = false
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $headers = array_merge(['X-SecurityID' => 'jig-token'], $headers);
        return $this->apiRequest($method, $url, $schema, $body, $headers, null, $writesLive);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function resolveUrl(string $url): string
    {
        return ActionCoreTest::BASE . str_replace(['{First}', '{Other}'], [$this->ids['First'], $this->ids['Other']], $url);
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response, ?string $field = null): array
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
        return $errors[0];
    }

    private function draftTitle(string $class, int|string $id): ?string
    {
        return Versioned::get_by_stage($class, Versioned::DRAFT)->byID($id)?->Title;
    }

    private function assertUnchanged(): void
    {
        $this->assertSame('First', $this->draftTitle(ActionRecord::class, $this->ids['First']));
        $this->assertSame('Second', $this->draftTitle(ActionRecord::class, $this->ids['Second']));
        $this->assertSame('Other', ActionOther::get()->byID($this->ids['Other'])?->Title);
    }

    private function assertProbeErrorContains(string $needle): void
    {
        $logged = array_filter(Probe::collected(), static function (array $line) use ($needle): bool {
            $text = ($line['type'] ?? '') === 'exception'
                ? ($line['class'] ?? '') . ': ' . ($line['message'] ?? '')
                : (string) ($line['message'] ?? '');
            return ($line['level'] ?? '') === 'error' && str_contains($text, $needle);
        });
        $this->assertNotEmpty($logged);
    }

    private static function flagMap(bool $default, array $overrides = []): array
    {
        $map = array_merge(array_fill_keys(ActionCoreTest::RECORD_FLAGS, $default), $overrides);
        ksort($map);
        return $map;
    }

    public static function provideNullReturnAnswersTheReloadedRecord(): array
    {
        return [
            'record' => [
                'title' => 'First',
                'className' => ActionRecord::class,
            ],
            'subclass' => [
                'title' => 'Child',
                'className' => ActionChild::class,
            ],
        ];
    }

    #[DataProvider('provideNullReturnAnswersTheReloadedRecord')]
    public function testNullReturnAnswersTheReloadedRecord(string $title, string $className): void
    {
        $id = $this->ids[$title];
        $this->actAs('editor');
        $response = $this->send('POST', ActionCoreTest::BASE . "records/$id:retitle", ['Title' => 'Renamed']);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame($id, $body['ID']);
        $this->assertSame('Renamed', $body['Title']);
        $this->assertSame($className, $body['meta']['className']);
        $this->assertSame($body['meta']['etag'], $response->getHeader('ETag'));
        $this->assertSame('Renamed', $this->draftTitle($className, $id));
    }

    public function testArrayReturnAnswersTheArrayAsTheWholeBody(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', $this->resolveUrl('records/{First}:link'), new stdClass(), 'sudo-mode');
        $this->assertStatus(200, $response);
        $this->assertSame(['active' => true], $this->decode($response));
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
    }

    public function testNewRecordReturnAnswers201WithLocation(): void
    {
        $this->actAs('editor');
        $before = ActionRecord::get()->count();
        $response = $this->send('POST', $this->resolveUrl('records/{First}:copy'), new stdClass());
        $this->assertStatus(201, $response);
        $body = $this->decode($response);
        $this->assertIsInt($body['ID']);
        $this->assertNotSame($this->ids['First'], $body['ID']);
        $this->assertSame('First', $body['Title']);
        $this->assertStringEndsWith('admin/api/action-test/records/' . $body['ID'], $response->getHeader('Location'));
        $this->assertSame($body['meta']['etag'], $response->getHeader('ETag'));
        $this->assertSame($before + 1, ActionRecord::get()->count());
    }

    public function testRemovedRecordAnswers204WithNoBody(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', ActionCoreTest::BASE . "records/{$this->ids['Second']}:remove", new stdClass());
        $this->assertStatus(204, $response);
        $this->assertSame('', (string) $response->getBody());
        $this->assertNull(ActionRecord::get()->byID($this->ids['Second']));
        $this->assertSame('First', $this->draftTitle(ActionRecord::class, $this->ids['First']));
    }

    public function testValidationExceptionAnswers422AndRollsBack(): void
    {
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('POST', $this->resolveUrl('records/{First}:reject'), new stdClass());
        $error = $this->assertSingleError(422, 'validation_failed', $response);
        $this->assertSame('The title is taken.', $error['value']);
        $this->assertSame('First', $this->draftTitle(ActionRecord::class, $this->ids['First']));
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public static function provideThrowableRollsTheActionBack(): array
    {
        return [
            'exception' => [
                'body' => ['kind' => 'exception'],
            ],
            'php error' => [
                'body' => ['kind' => 'error'],
            ],
        ];
    }

    #[DataProvider('provideThrowableRollsTheActionBack')]
    public function testThrowableRollsTheActionBack(array $body): void
    {
        $this->expectProbeLog('error', '/Secret detail 42/');
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('POST', $this->resolveUrl('records/{First}:fail'), $body);
        $error = $this->assertSingleError(500, 'server_error', $response);
        $this->assertStringNotContainsString('Secret detail', $error['value']);
        $this->assertSame('First', $this->draftTitle(ActionRecord::class, $this->ids['First']));
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public static function provideActionNotAvailable(): array
    {
        return [
            'record action on another class' => [
                'url' => 'others/{Other}:retitle',
            ],
            'collection action on a record address' => [
                'url' => 'records/{First}:tally',
            ],
        ];
    }

    #[DataProvider('provideActionNotAvailable')]
    public function testActionNotAvailable(string $url): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', $this->resolveUrl($url), []);
        $this->assertSingleError(422, 'action_not_available', $response);
        $this->assertUnchanged();
        $this->assertSame(1, ActionOther::get()->count());
    }

    public function testOneNameOnTwoClassesRunsTheEntryOfTheRecordsClass(): void
    {
        $this->actAs('editor');
        $first = $this->send('POST', $this->resolveUrl('records/{First}:touch'), ['Title' => 'Touched']);
        $this->assertStatus(200, $first);
        $this->assertSame('Touched', $this->decode($first)['Title']);
        $second = $this->send('POST', $this->resolveUrl('others/{Other}:touch'), new stdClass(), 'sudo-mode');
        $this->assertStatus(200, $second);
        $this->assertSame(['active' => true], $this->decode($second));
        $this->assertSame('Other', ActionOther::get()->byID($this->ids['Other'])->Title);
    }

    public static function provideFailedCheckIsForbidden(): array
    {
        return [
            'viewer on canEdit' => [
                'role' => 'viewer',
                'action' => 'retitle',
            ],
            'editor on canStamp' => [
                'role' => 'editor',
                'action' => 'stamp',
            ],
        ];
    }

    #[DataProvider('provideFailedCheckIsForbidden')]
    public function testFailedCheckIsForbidden(string $role, string $action): void
    {
        $this->actAs($role);
        $response = $this->send('POST', $this->resolveUrl("records/{First}:$action"), ['Title' => 'Nope']);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertUnchanged();
    }

    public function testDeclaredFieldThatTheFormDoesNotOfferIsForbiddenWithTheField(): void
    {
        $this->actAs('administrator');
        $response = $this->send('POST', $this->resolveUrl('records/{First}:lock'), ['Title' => 'Nope']);
        $this->assertSingleError(403, 'forbidden', $response, 'Locked');
        $this->assertUnchanged();
    }

    public function testActionKeyVariantChecksTheDeclaredFieldsAgainstThatVariantWithoutItsReadOnlyList(): void
    {
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            [
                'class' => ActionRecord::class,
                'module' => 'action-test',
                'name' => 'records',
                'variants' => [
                    'locking' => ['method' => 'getLockingFields', 'read_only' => ['Locked']],
                    'empty' => ['method' => 'getEmptyFields'],
                ],
            ],
            ['class' => ActionOther::class, 'module' => 'action-test', 'name' => 'others'],
        ]);
        $actions = Config::inst()->get(ActionRegistry::class, 'actions');
        $actions[] = ['name' => 'lock-in-variant', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'fields' => ['Locked'], 'variant' => 'locking'];
        $actions[] = ['name' => 'lock-in-empty', 'classes' => [ActionRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'fields' => ['Locked'], 'variant' => 'empty'];
        Config::modify()->set(ActionRegistry::class, 'actions', $actions);
        $this->actAs('administrator');
        $response = $this->send('POST', $this->resolveUrl('records/{First}:lock-in-variant'), ['Title' => 'Locked in']);
        $this->assertStatus(200, $response);
        $this->assertSame('Locked in', $this->draftTitle(ActionRecord::class, $this->ids['First']));
        $response = $this->send('POST', $this->resolveUrl('records/{First}:lock-in-empty'), ['Title' => 'Nope']);
        $this->assertSingleError(403, 'forbidden', $response, 'Locked');
        $this->assertSame('Locked in', $this->draftTitle(ActionRecord::class, $this->ids['First']));
        $response = $this->send('PATCH', $this->resolveUrl('records/{First}?variant=locking'), ['Locked' => 'x']);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Locked');
    }

    public function testActionWithoutWritesLiveThatChangesALiveTableAnswers500AndRollsBack(): void
    {
        $this->expectProbeLog('error', '/ActionRecord_Live/');
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('POST', $this->resolveUrl('records/{First}:publish-unflagged'), new stdClass());
        $error = $this->assertSingleError(500, 'server_error', $response);
        $this->assertStringNotContainsString('_Live', $error['value']);
        $this->assertStringNotContainsString('ActionRecord', $error['value']);
        $this->assertNull(Versioned::get_by_stage(ActionRecord::class, Versioned::LIVE)->byID($this->ids['First']));
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public function testActionWithWritesLivePassesTheLiveTableGuard(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', $this->resolveUrl('records/{First}:publish'), new stdClass(), 'record', [], true);
        $this->assertStatus(200, $response);
        $this->assertSame('published', $this->decode($response)['meta']['status']);
        $live = Versioned::get_by_stage(ActionRecord::class, Versioned::LIVE)->byID($this->ids['First']);
        $this->assertNotNull($live);
        $this->assertSame('First', $live->Title);
    }

    public function testSudoModeAppliesToRecordAndCollectionActionsBeforeIfMatch(): void
    {
        Config::modify()->set(ActionRecord::class, 'require_sudo_mode', true);
        $this->actAs('editor');
        $url = $this->resolveUrl('records/{First}:retitle');
        $stale = $this->send('POST', $url, ['Title' => 'Sudo'], 'record', ['If-Match' => '"stale"']);
        $this->assertSingleError(403, 'sudo_required', $stale);
        $this->assertUnchanged();
        $collection = $this->send('POST', ActionCoreTest::BASE . 'records:tally', []);
        $this->assertSingleError(403, 'sudo_required', $collection);
        $this->assertSame(1, ActionOther::get()->count());
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
        $response = $this->send('POST', $url, ['Title' => 'Sudo']);
        $this->assertStatus(200, $response);
        $this->assertSame('Sudo', $this->decode($response)['Title']);
    }

    public function testIfMatchIsCheckedOnARecordActionAfterAccessAndBeforeTheBody(): void
    {
        $this->actAs('editor');
        $url = $this->resolveUrl('records/{First}:retitle');
        $token = $this->send('GET', $this->resolveUrl('records/{First}'))->getHeader('ETag');
        $stale = $this->send('POST', $url, [], 'record', ['If-Match' => '"0000"']);
        $this->assertSingleError(412, 'edit_conflict', $stale);
        $this->assertSame($token, $stale->getHeader('ETag'));
        $this->assertSame('First', $this->draftTitle(ActionRecord::class, $this->ids['First']));
        $matched = $this->send('POST', $url, ['Title' => 'Matched'], 'record', ['If-Match' => $token]);
        $this->assertStatus(200, $matched);
        $this->assertSame('Matched', $this->decode($matched)['Title']);
        Config::modify()->set(ApiController::class, 'require_if_match', true);
        $missing = $this->send('POST', $url, ['Title' => 'No header']);
        $this->assertSingleError(428, 'precondition_required', $missing);
        $this->assertSame('Matched', $this->draftTitle(ActionRecord::class, $this->ids['First']));
    }

    public function testRecordActionBodyThatIsNotAnObjectIs400(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', $this->resolveUrl('records/{First}:retitle'), []);
        $this->assertSingleError(400, 'invalid_json', $response);
        $this->assertUnchanged();
    }

    public static function provideMetaCanHasActionFlags(): array
    {
        return [
            'administrator' => [
                'role' => 'administrator',
                'recordCan' => ActionCoreTest::flagMap(true),
                'otherFlag' => true,
            ],
            'editor' => [
                'role' => 'editor',
                'recordCan' => ActionCoreTest::flagMap(true, ['stamp' => false]),
                'otherFlag' => true,
            ],
            'viewer' => [
                'role' => 'viewer',
                'recordCan' => ActionCoreTest::flagMap(false),
                'otherFlag' => false,
            ],
        ];
    }

    #[DataProvider('provideMetaCanHasActionFlags')]
    public function testMetaCanHasActionFlags(string $role, array $recordCan, bool $otherFlag): void
    {
        $this->actAs($role);
        $record = $this->send('GET', $this->resolveUrl('records/{First}'));
        $this->assertStatus(200, $record);
        $can = $this->decode($record)['meta']['can'];
        ksort($can);
        $this->assertSame($recordCan, $can);
        $other = $this->send('GET', $this->resolveUrl('others/{Other}'));
        $this->assertStatus(200, $other);
        $otherCan = $this->decode($other)['meta']['can'];
        ksort($otherCan);
        $this->assertSame(['delete' => $otherFlag, 'edit' => $otherFlag, 'touch' => $otherFlag], $otherCan);
    }

    public function testListRowMetaCanHasTheSameActionFlags(): void
    {
        $this->actAs('editor');
        $response = $this->send('GET', ActionCoreTest::BASE . 'records', null, 'paged-list');
        $this->assertStatus(200, $response);
        $items = $this->decode($response)['items'];
        $this->assertNotEmpty($items);
        foreach ($items as $item) {
            $can = $item['meta']['can'];
            ksort($can);
            $this->assertSame(ActionCoreTest::flagMap(true, ['stamp' => false]), $can);
        }
    }

    public static function provideRootListsActions(): array
    {
        return [
            'administrator' => [
                'role' => 'administrator',
            ],
            'viewer' => [
                'role' => 'viewer',
            ],
        ];
    }

    #[DataProvider('provideRootListsActions')]
    public function testRootListsActions(string $role): void
    {
        $this->actAs($role);
        $response = $this->send('GET', 'admin/api', null, 'api-root');
        $this->assertStatus(200, $response);
        $resources = $this->decode($response)['modules']['action-test']['resources'];
        $actions = $resources['records']['actions'];
        sort($actions);
        $this->assertSame(
            ['copy', 'fail', 'link', 'lock', 'publish', 'publish-unflagged', 'reject', 'remove', 'retitle', 'stamp', 'touch'],
            $actions
        );
        $collectionActions = $resources['records']['collectionActions'];
        usort($collectionActions, static fn (array $a, array $b): int => strcmp($a['name'], $b['name']));
        $this->assertSame(
            [['name' => 'tally', 'needsBody' => false], ['name' => 'tally-fail', 'needsBody' => true]],
            $collectionActions
        );
        $this->assertSame(['touch'], $resources['others']['actions']);
        $this->assertSame([], $resources['others']['collectionActions']);
    }

    public function testCollectionActionRunsItsHandlerAndReturnsItsResponse(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', ActionCoreTest::BASE . 'records:tally', ['note' => 'hello'], 'sudo-mode');
        $this->assertStatus(200, $response);
        $this->assertSame(['active' => true], $this->decode($response));
        $this->assertSame('done', $response->getHeader('X-Tally'));
        $this->assertSame(1, ActionOther::get()->filter('Title', 'tally:jig-editor@example.com:hello')->count());
        $this->assertSame(2, ActionOther::get()->count());
    }

    public static function provideCollectionActionRefused(): array
    {
        return [
            'can fails' => [
                'role' => 'viewer',
                'restrictSection' => false,
            ],
            'cannot view the class' => [
                'role' => 'no-permissions',
                'restrictSection' => false,
            ],
            'no section code' => [
                'role' => 'editor',
                'restrictSection' => true,
            ],
        ];
    }

    #[DataProvider('provideCollectionActionRefused')]
    public function testCollectionActionRefused(string $role, bool $restrictSection): void
    {
        if ($restrictSection) {
            Config::modify()->set(ResourceRegistry::class, 'served_classes', [
                ['class' => ActionRecord::class, 'module' => 'action-test', 'name' => 'records', 'permission' => 'CMS_ACCESS_SecurityAdmin'],
                ['class' => ActionOther::class, 'module' => 'action-test', 'name' => 'others'],
            ]);
        }
        $this->actAs($role);
        $response = $this->send('POST', ActionCoreTest::BASE . 'records:tally', ['note' => 'x']);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertSame(1, ActionOther::get()->count());
    }

    public function testCollectionActionThatThrowsAnswers500AndRollsBack(): void
    {
        $this->expectProbeLog('error', '/Secret detail 42/');
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('POST', ActionCoreTest::BASE . 'records:tally-fail', new stdClass());
        $error = $this->assertSingleError(500, 'server_error', $response);
        $this->assertStringNotContainsString('Secret detail', $error['value']);
        $this->assertSame(1, ActionOther::get()->count());
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public function testCollectionActionBodyThatIsNotAnObjectIs400(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', ActionCoreTest::BASE . 'records:tally', []);
        $this->assertSingleError(400, 'invalid_json', $response);
        $this->assertSame(1, ActionOther::get()->count());
    }

    public static function provideInvalidActionStopsTheRegistry(): array
    {
        $entry = [
            'name' => 'broken',
            'classes' => [ActionRecord::class],
            'can' => 'canEdit',
            'handler' => RetitleHandler::class,
        ];
        return [
            'no can key' => [
                'entries' => [array_diff_key($entry, ['can' => true])],
            ],
            'can method the model lacks' => [
                'entries' => [array_merge($entry, ['can' => 'canFly'])],
            ],
            'empty classes' => [
                'entries' => [array_merge($entry, ['classes' => []])],
            ],
            'no classes key' => [
                'entries' => [array_diff_key($entry, ['classes' => true])],
            ],
            'class no resource serves' => [
                'entries' => [array_merge($entry, ['classes' => [Group::class]])],
            ],
            'class that does not exist' => [
                'entries' => [array_merge($entry, ['classes' => ['SilverStripe\Admin\Tests\Api\ActionCoreTest\NoSuchClass']])],
            ],
            'record handler with no handle method' => [
                'entries' => [array_merge($entry, ['handler' => stdClass::class])],
            ],
            'handler class that does not exist' => [
                'entries' => [array_merge($entry, ['handler' => 'SilverStripe\Admin\Tests\Api\ActionCoreTest\NoSuchHandler'])],
            ],
            'collection handler that is not a CollectionActionHandler' => [
                'entries' => [array_merge($entry, ['collection' => true])],
            ],
            'one name twice on one class' => [
                'entries' => [$entry, $entry],
            ],
        ];
    }

    #[DataProvider('provideInvalidActionStopsTheRegistry')]
    public function testInvalidActionStopsTheRegistry(array $entries): void
    {
        $this->expectProbeLog('error', '/broken/');
        Config::modify()->set(ActionRegistry::class, 'actions', $entries);
        $this->actAs('administrator');
        $response = $this->send('GET', 'admin/api', null, 'api-root');
        $this->assertSingleError(500, 'server_error', $response);
        $this->assertProbeErrorContains('broken');
    }

    public static function provideUnknownActionIsNotFound(): array
    {
        return [
            'unknown record action' => [
                'url' => 'records/{First}:nope',
                'role' => 'editor',
            ],
            'record address with no action' => [
                'url' => 'records/{First}',
                'role' => 'editor',
            ],
            'empty action name' => [
                'url' => 'records/{First}:',
                'role' => 'editor',
            ],
            'id that is not a number' => [
                'url' => 'records/abc:retitle',
                'role' => 'editor',
            ],
            'record that does not exist' => [
                'url' => 'records/999999:retitle',
                'role' => 'editor',
            ],
            'record the user cannot view' => [
                'url' => 'records/{First}:retitle',
                'role' => 'no-permissions',
            ],
            'unknown collection action' => [
                'url' => 'records:nope',
                'role' => 'editor',
            ],
            'collection action on a resource it does not cover' => [
                'url' => 'others:tally',
                'role' => 'editor',
            ],
        ];
    }

    #[DataProvider('provideUnknownActionIsNotFound')]
    public function testUnknownActionIsNotFound(string $url, string $role): void
    {
        $this->actAs($role);
        $response = $this->send('POST', $this->resolveUrl($url), ['Title' => 'Nope']);
        $this->assertSingleError(404, 'not_found', $response);
        $this->assertUnchanged();
        $this->assertSame(1, ActionOther::get()->count());
    }

    public static function provideActionRoutesNeedLoginAndToken(): array
    {
        return [
            'anonymous on a record action' => [
                'role' => 'anonymous',
                'url' => 'records/{First}:retitle',
                'withToken' => true,
                'status' => 401,
                'code' => 'unauthenticated',
            ],
            'editor without token on a record action' => [
                'role' => 'editor',
                'url' => 'records/{First}:retitle',
                'withToken' => false,
                'status' => 403,
                'code' => 'invalid_csrf_token',
            ],
            'anonymous on a collection action' => [
                'role' => 'anonymous',
                'url' => 'records:tally',
                'withToken' => true,
                'status' => 401,
                'code' => 'unauthenticated',
            ],
            'editor without token on a collection action' => [
                'role' => 'editor',
                'url' => 'records:tally',
                'withToken' => false,
                'status' => 403,
                'code' => 'invalid_csrf_token',
            ],
        ];
    }

    #[DataProvider('provideActionRoutesNeedLoginAndToken')]
    public function testActionRoutesNeedLoginAndToken(string $role, string $url, bool $withToken, int $status, string $code): void
    {
        $this->actAs($role);
        $url = $this->resolveUrl($url);
        $body = ['Title' => 'Nope'];
        $response = $withToken ? $this->send('POST', $url, $body) : $this->apiRequest('POST', $url, 'record', $body);
        $this->assertSingleError($status, $code, $response);
        $this->assertUnchanged();
        $this->assertSame(1, ActionOther::get()->count());
    }

    public function testResourceWithOneCreatableClassTakesACreateWithNoClassName(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', ActionCoreTest::BASE . 'others', ['Title' => 'Created']);
        $this->assertStatus(201, $response);
        $body = $this->decode($response);
        $this->assertSame(ActionOther::class, $body['meta']['className']);
        $this->assertSame('Created', $body['Title']);
        $this->assertStringEndsWith('admin/api/action-test/others/' . $body['ID'], $response->getHeader('Location'));
    }
}
