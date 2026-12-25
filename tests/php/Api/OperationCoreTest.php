<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\OperationChild;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\OperationOther;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\OperationRecord;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\CopyHandler;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\EntryHandler;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\FailHandler;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\InvalidHandler;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\LinkHandler;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\PublishHandler;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\RemoveHandler;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\RetitleHandler;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\TallyFailHandler;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\TallyHandler;
use SilverStripe\Admin\Tests\Api\OperationCoreTest\UntypedHandler;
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

class OperationCoreTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        OperationRecord::class,
        OperationChild::class,
        OperationOther::class,
    ];

    private const BASE = 'admin/api/operation-test/';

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
            ['class' => OperationRecord::class, 'module' => 'operation-test', 'name' => 'records'],
            ['class' => OperationOther::class, 'module' => 'operation-test', 'name' => 'others'],
        ]);
        Config::modify()->set(OperationRegistry::class, 'operations', [
            ['name' => 'retitle', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'fields' => ['Title']],
            ['name' => 'stamp', 'classes' => [OperationRecord::class], 'can' => 'canStamp', 'handler' => RetitleHandler::class],
            ['name' => 'link', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => LinkHandler::class],
            ['name' => 'copy', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => CopyHandler::class],
            ['name' => 'remove', 'classes' => [OperationRecord::class], 'can' => 'canDelete', 'handler' => RemoveHandler::class],
            ['name' => 'reject', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => InvalidHandler::class],
            ['name' => 'fail', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => FailHandler::class],
            ['name' => 'lock', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'fields' => ['Locked']],
            ['name' => 'publish-unflagged', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => PublishHandler::class],
            ['name' => 'publish', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => PublishHandler::class, 'writes_live' => true],
            ['name' => 'touch', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class],
            ['name' => 'touch', 'classes' => [OperationOther::class], 'can' => 'canEdit', 'handler' => LinkHandler::class],
            ['name' => 'tally', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => TallyHandler::class, 'collection' => true, 'needs_body' => false],
            ['name' => 'tally-fail', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => TallyFailHandler::class, 'collection' => true],
            ['name' => 'child-tally', 'classes' => [OperationChild::class], 'can' => 'canEdit', 'handler' => TallyHandler::class, 'collection' => true],
        ]);
        foreach ([[OperationRecord::class, 'First'], [OperationRecord::class, 'Second'], [OperationChild::class, 'Child'], [OperationOther::class, 'Other']] as [$class, $title]) {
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
        return OperationCoreTest::BASE . str_replace(['{First}', '{Other}'], [$this->ids['First'], $this->ids['Other']], $url);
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
        $this->assertSame('First', $this->draftTitle(OperationRecord::class, $this->ids['First']));
        $this->assertSame('Second', $this->draftTitle(OperationRecord::class, $this->ids['Second']));
        $this->assertSame('Other', OperationOther::get()->byID($this->ids['Other'])?->Title);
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
        $map = array_merge(array_fill_keys(OperationCoreTest::RECORD_FLAGS, $default), $overrides);
        ksort($map);
        return $map;
    }

    public static function provideOperationThatChangesTheRecordAnswersItsRepresentation(): array
    {
        return [
            'record' => [
                'title' => 'First',
                'className' => OperationRecord::class,
            ],
            'subclass' => [
                'title' => 'Child',
                'className' => OperationChild::class,
            ],
        ];
    }

    #[DataProvider('provideOperationThatChangesTheRecordAnswersItsRepresentation')]
    public function testOperationThatChangesTheRecordAnswersItsRepresentation(string $title, string $className): void
    {
        $id = $this->ids[$title];
        $this->actAs('editor');
        $response = $this->send('POST', OperationCoreTest::BASE . "records/$id:retitle", ['Title' => 'Renamed']);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame($id, $body['ID']);
        $this->assertSame('Renamed', $body['Title']);
        $this->assertSame($className, $body['meta']['className']);
        $this->assertNotNull($body['meta']['etag']);
        $this->assertSame($body['meta']['etag'], $response->getHeader('ETag'));
        $this->assertStringContainsString('no-store', $response->getHeader('Cache-Control'));
        $this->assertSame('Renamed', $this->draftTitle($className, $id));
    }

    public function testArrayReturnAnswersTheArrayAsTheWholeBody(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', $this->resolveUrl('records/{First}:link'), new stdClass(), 'sudo-mode');
        $this->assertStatus(200, $response);
        $this->assertSame(['active' => true], $this->decode($response));
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
        $this->assertNull($response->getHeader('ETag'));
    }

    public function testOperationThatMakesARecordAnswers200WithTheNewRecordAndNoLocation(): void
    {
        $this->actAs('editor');
        $before = OperationRecord::get()->count();
        $response = $this->send('POST', $this->resolveUrl('records/{First}:copy'), new stdClass());
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertIsInt($body['ID']);
        $this->assertNotSame($this->ids['First'], $body['ID']);
        $this->assertSame('First', $body['Title']);
        $this->assertNull($response->getHeader('Location'));
        $this->assertSame($body['meta']['etag'], $response->getHeader('ETag'));
        $this->assertSame($before + 1, OperationRecord::get()->count());
        $this->assertNotNull(OperationRecord::get()->byID($body['ID']));
    }

    public function testOperationThatRemovesItsRecordAnswersItsId(): void
    {
        $this->actAs('editor');
        $secondId = $this->ids['Second'];
        $response = $this->send('POST', OperationCoreTest::BASE . "records/$secondId:remove", new stdClass(), 'removed-record');
        $this->assertStatus(200, $response);
        $this->assertSame(['id' => (int) $secondId], $this->decode($response));
        $this->assertNull($response->getHeader('ETag'));
        $this->assertNull(OperationRecord::get()->byID($secondId));
        $this->assertSame('First', $this->draftTitle(OperationRecord::class, $this->ids['First']));
    }

    public function testValidationExceptionAnswers422AndRollsBack(): void
    {
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('POST', $this->resolveUrl('records/{First}:reject'), new stdClass());
        $error = $this->assertSingleError(422, 'validation_failed', $response);
        $this->assertSame('The title is taken.', $error['value']);
        $this->assertSame('First', $this->draftTitle(OperationRecord::class, $this->ids['First']));
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public static function provideThrowableRollsTheOperationBack(): array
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

    #[DataProvider('provideThrowableRollsTheOperationBack')]
    public function testThrowableRollsTheOperationBack(array $body): void
    {
        $this->expectProbeLog('error', '/Secret detail 42/');
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('POST', $this->resolveUrl('records/{First}:fail'), $body);
        $error = $this->assertSingleError(500, 'server_error', $response);
        $this->assertStringNotContainsString('Secret detail', $error['value']);
        $this->assertSame('First', $this->draftTitle(OperationRecord::class, $this->ids['First']));
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public static function provideOperationNotAvailable(): array
    {
        return [
            'record operation on another class' => [
                'url' => 'others/{Other}:retitle',
            ],
            'collection operation on a record address' => [
                'url' => 'records/{First}:tally',
            ],
        ];
    }

    #[DataProvider('provideOperationNotAvailable')]
    public function testOperationNotAvailable(string $url): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', $this->resolveUrl($url), []);
        $this->assertSingleError(422, 'operation_not_available', $response);
        $this->assertUnchanged();
        $this->assertSame(1, OperationOther::get()->count());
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
        $this->assertSame('Other', OperationOther::get()->byID($this->ids['Other'])->Title);
    }

    public static function provideFailedCheckIsForbidden(): array
    {
        return [
            'viewer on canEdit' => [
                'role' => 'viewer',
                'operation' => 'retitle',
            ],
            'editor on canStamp' => [
                'role' => 'editor',
                'operation' => 'stamp',
            ],
        ];
    }

    #[DataProvider('provideFailedCheckIsForbidden')]
    public function testFailedCheckIsForbidden(string $role, string $operation): void
    {
        $this->actAs($role);
        $response = $this->send('POST', $this->resolveUrl("records/{First}:$operation"), ['Title' => 'Nope']);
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

    public function testOperationKeyVariantChecksTheDeclaredFieldsAgainstThatVariantWithoutItsReadOnlyList(): void
    {
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            [
                'class' => OperationRecord::class,
                'module' => 'operation-test',
                'name' => 'records',
                'variants' => [
                    'locking' => ['method' => 'getLockingFields', 'read_only' => ['Locked']],
                    'empty' => ['method' => 'getEmptyFields'],
                ],
            ],
            ['class' => OperationOther::class, 'module' => 'operation-test', 'name' => 'others'],
        ]);
        $operations = Config::inst()->get(OperationRegistry::class, 'operations');
        $operations[] = ['name' => 'lock-in-variant', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'fields' => ['Locked'], 'variant' => 'locking'];
        $operations[] = ['name' => 'lock-in-empty', 'classes' => [OperationRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'fields' => ['Locked'], 'variant' => 'empty'];
        Config::modify()->set(OperationRegistry::class, 'operations', $operations);
        $this->actAs('administrator');
        $response = $this->send('POST', $this->resolveUrl('records/{First}:lock-in-variant'), ['Title' => 'Locked in']);
        $this->assertStatus(200, $response);
        $this->assertSame('Locked in', $this->draftTitle(OperationRecord::class, $this->ids['First']));
        $response = $this->send('POST', $this->resolveUrl('records/{First}:lock-in-empty'), ['Title' => 'Nope']);
        $this->assertSingleError(403, 'forbidden', $response, 'Locked');
        $this->assertSame('Locked in', $this->draftTitle(OperationRecord::class, $this->ids['First']));
        $response = $this->send('PATCH', $this->resolveUrl('records/{First}?variant=locking'), ['Locked' => 'x']);
        $this->assertSingleError(422, 'field_not_writable', $response, 'Locked');
    }

    public function testOperationWithoutWritesLiveThatChangesALiveTableAnswers500AndRollsBack(): void
    {
        $this->expectProbeLog('error', '/OperationRecord_Live/');
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('POST', $this->resolveUrl('records/{First}:publish-unflagged'), new stdClass());
        $error = $this->assertSingleError(500, 'server_error', $response);
        $this->assertStringNotContainsString('_Live', $error['value']);
        $this->assertStringNotContainsString('OperationRecord', $error['value']);
        $this->assertNull(Versioned::get_by_stage(OperationRecord::class, Versioned::LIVE)->byID($this->ids['First']));
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public function testOperationWithWritesLivePassesTheLiveTableGuard(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', $this->resolveUrl('records/{First}:publish'), new stdClass(), 'record', [], true);
        $this->assertStatus(200, $response);
        $this->assertSame('published', $this->decode($response)['meta']['status']);
        $live = Versioned::get_by_stage(OperationRecord::class, Versioned::LIVE)->byID($this->ids['First']);
        $this->assertNotNull($live);
        $this->assertSame('First', $live->Title);
    }

    public function testSudoModeAppliesToRecordAndCollectionOperationsBeforeIfMatch(): void
    {
        Config::modify()->set(OperationRecord::class, 'require_sudo_mode', true);
        $this->actAs('editor');
        $url = $this->resolveUrl('records/{First}:retitle');
        $stale = $this->send('POST', $url, ['Title' => 'Sudo'], 'record', ['If-Match' => '"stale"']);
        $this->assertSingleError(403, 'sudo_required', $stale);
        $this->assertUnchanged();
        $collection = $this->send('POST', OperationCoreTest::BASE . 'records:tally', []);
        $this->assertSingleError(403, 'sudo_required', $collection);
        $this->assertSame(1, OperationOther::get()->count());
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
        $response = $this->send('POST', $url, ['Title' => 'Sudo']);
        $this->assertStatus(200, $response);
        $this->assertSame('Sudo', $this->decode($response)['Title']);
    }

    public function testIfMatchIsCheckedOnARecordOperationAfterAccessAndBeforeTheBody(): void
    {
        $this->actAs('editor');
        $url = $this->resolveUrl('records/{First}:retitle');
        $token = $this->send('GET', $this->resolveUrl('records/{First}'))->getHeader('ETag');
        $stale = $this->send('POST', $url, [], 'record', ['If-Match' => '"0000"']);
        $this->assertSingleError(412, 'edit_conflict', $stale);
        $this->assertSame($token, $stale->getHeader('ETag'));
        $this->assertSame('First', $this->draftTitle(OperationRecord::class, $this->ids['First']));
        $matched = $this->send('POST', $url, ['Title' => 'Matched'], 'record', ['If-Match' => $token]);
        $this->assertStatus(200, $matched);
        $this->assertSame('Matched', $this->decode($matched)['Title']);
        Config::modify()->set(ApiController::class, 'require_if_match', true);
        $missing = $this->send('POST', $url, ['Title' => 'No header']);
        $this->assertSingleError(428, 'precondition_required', $missing);
        $this->assertSame('Matched', $this->draftTitle(OperationRecord::class, $this->ids['First']));
    }

    public function testRecordOperationBodyThatIsNotAnObjectIs400(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', $this->resolveUrl('records/{First}:retitle'), []);
        $this->assertSingleError(400, 'invalid_json', $response);
        $this->assertUnchanged();
    }

    public static function provideMetaCanHasOperationFlags(): array
    {
        return [
            'administrator' => [
                'role' => 'administrator',
                'recordCan' => OperationCoreTest::flagMap(true),
                'otherFlag' => true,
            ],
            'editor' => [
                'role' => 'editor',
                'recordCan' => OperationCoreTest::flagMap(true, ['stamp' => false]),
                'otherFlag' => true,
            ],
            'viewer' => [
                'role' => 'viewer',
                'recordCan' => OperationCoreTest::flagMap(false),
                'otherFlag' => false,
            ],
        ];
    }

    #[DataProvider('provideMetaCanHasOperationFlags')]
    public function testMetaCanHasOperationFlags(string $role, array $recordCan, bool $otherFlag): void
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

    public function testListRowMetaCanHasTheSameOperationFlags(): void
    {
        $this->actAs('editor');
        $response = $this->send('GET', OperationCoreTest::BASE . 'records', null, 'paged-list');
        $this->assertStatus(200, $response);
        $items = $this->decode($response)['items'];
        $this->assertNotEmpty($items);
        foreach ($items as $item) {
            $can = $item['meta']['can'];
            ksort($can);
            $this->assertSame(OperationCoreTest::flagMap(true, ['stamp' => false]), $can);
        }
    }

    public static function provideRootListsOperations(): array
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

    #[DataProvider('provideRootListsOperations')]
    public function testRootListsOperations(string $role): void
    {
        $this->actAs($role);
        $response = $this->send('GET', 'admin/api', null, 'api-root');
        $this->assertStatus(200, $response);
        $resources = $this->decode($response)['modules']['operation-test']['resources'];
        $operations = $resources['records']['operations'];
        sort($operations);
        $this->assertSame(
            ['copy', 'fail', 'link', 'lock', 'publish', 'publish-unflagged', 'reject', 'remove', 'retitle', 'stamp', 'touch'],
            $operations
        );
        $collectionOperations = $resources['records']['collectionOperations'];
        usort($collectionOperations, static fn (array $a, array $b): int => strcmp($a['name'], $b['name']));
        $this->assertSame(
            [['name' => 'tally', 'needsBody' => false], ['name' => 'tally-fail', 'needsBody' => true]],
            $collectionOperations
        );
        $this->assertSame(['touch'], $resources['others']['operations']);
        $this->assertSame([], $resources['others']['collectionOperations']);
    }

    public function testCollectionOperationRunsItsHandlerAndAnswersItsArray(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', OperationCoreTest::BASE . 'records:tally', ['note' => 'hello'], 'sudo-mode');
        $this->assertStatus(200, $response);
        $this->assertSame(['active' => true], $this->decode($response));
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
        $this->assertSame(1, OperationOther::get()->filter('Title', 'tally:jig-editor@example.com:hello')->count());
        $this->assertSame(2, OperationOther::get()->count());
    }

    public function testCollectionHandlerGetsTheEntryOfTheResourceItWasCalledOn(): void
    {
        Config::modify()->merge(OperationRegistry::class, 'operations', [
            ['name' => 'whoami', 'classes' => [OperationRecord::class, OperationOther::class], 'can' => 'canEdit', 'handler' => EntryHandler::class, 'collection' => true, 'needs_body' => false],
        ]);
        $this->actAs('editor');
        $response = $this->send('POST', OperationCoreTest::BASE . 'records:whoami', new stdClass(), 'sudo-mode');
        $this->assertStatus(200, $response);
        $this->assertSame(['active' => true], $this->decode($response));
        $this->assertSame(1, OperationOther::get()->filter('Title', 'operation-test/records')->count());
        $this->assertSame(0, OperationOther::get()->filter('Title', 'operation-test/others')->count());
        $response = $this->send('POST', OperationCoreTest::BASE . 'others:whoami', new stdClass(), 'sudo-mode');
        $this->assertStatus(200, $response);
        $this->assertSame(['active' => true], $this->decode($response));
        $this->assertSame(1, OperationOther::get()->filter('Title', 'operation-test/others')->count());
        $this->assertSame(1, OperationOther::get()->filter('Title', 'operation-test/records')->count());
        $this->assertSame(3, OperationOther::get()->count());
    }

    public static function provideCollectionOperationRefused(): array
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

    #[DataProvider('provideCollectionOperationRefused')]
    public function testCollectionOperationRefused(string $role, bool $restrictSection): void
    {
        if ($restrictSection) {
            Config::modify()->set(ResourceRegistry::class, 'served_classes', [
                ['class' => OperationRecord::class, 'module' => 'operation-test', 'name' => 'records', 'permission' => 'CMS_ACCESS_SecurityAdmin'],
                ['class' => OperationOther::class, 'module' => 'operation-test', 'name' => 'others'],
            ]);
        }
        $this->actAs($role);
        $response = $this->send('POST', OperationCoreTest::BASE . 'records:tally', ['note' => 'x']);
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertSame(1, OperationOther::get()->count());
    }

    public function testCollectionOperationThatThrowsAnswers500AndRollsBack(): void
    {
        $this->expectProbeLog('error', '/Secret detail 42/');
        $this->actAs('editor');
        $depth = DB::get_conn()->transactionDepth();
        $response = $this->send('POST', OperationCoreTest::BASE . 'records:tally-fail', new stdClass());
        $error = $this->assertSingleError(500, 'server_error', $response);
        $this->assertStringNotContainsString('Secret detail', $error['value']);
        $this->assertSame(1, OperationOther::get()->count());
        $this->assertSame($depth, DB::get_conn()->transactionDepth());
    }

    public function testCollectionOperationBodyThatIsNotAnObjectIs400(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', OperationCoreTest::BASE . 'records:tally', []);
        $this->assertSingleError(400, 'invalid_json', $response);
        $this->assertSame(1, OperationOther::get()->count());
    }

    public static function provideInvalidOperationStopsTheRegistry(): array
    {
        $entry = [
            'name' => 'broken',
            'classes' => [OperationRecord::class],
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
                'entries' => [array_merge($entry, ['classes' => ['SilverStripe\Admin\Tests\Api\OperationCoreTest\NoSuchClass']])],
            ],
            'record handler with no handle method' => [
                'entries' => [array_merge($entry, ['handler' => stdClass::class])],
            ],
            'record handler with a handle method that is not a RecordOperationHandler' => [
                'entries' => [array_merge($entry, ['handler' => UntypedHandler::class])],
            ],
            'handler class that does not exist' => [
                'entries' => [array_merge($entry, ['handler' => 'SilverStripe\Admin\Tests\Api\OperationCoreTest\NoSuchHandler'])],
            ],
            'collection handler that is not a CollectionOperationHandler' => [
                'entries' => [array_merge($entry, ['collection' => true])],
            ],
            'one name twice on one class' => [
                'entries' => [$entry, $entry],
            ],
            'permission with can' => [
                'entries' => [array_merge($entry, [
                    'handler' => TallyHandler::class,
                    'collection' => true,
                    'permission' => 'CMS_ACCESS',
                ])],
            ],
            'permission on a record operation' => [
                'entries' => [array_merge($entry, ['permission' => 'CMS_ACCESS'])],
            ],
            'permission in place of can on a record operation' => [
                'entries' => [array_merge(array_diff_key($entry, ['can' => true]), ['permission' => 'CMS_ACCESS'])],
            ],
        ];
    }

    #[DataProvider('provideInvalidOperationStopsTheRegistry')]
    public function testInvalidOperationStopsTheRegistry(array $entries): void
    {
        $this->expectProbeLog('error', '/broken/');
        Config::modify()->set(OperationRegistry::class, 'operations', $entries);
        $this->actAs('administrator');
        $response = $this->send('GET', 'admin/api', null, 'api-root');
        $this->assertSingleError(500, 'server_error', $response);
        $this->assertProbeErrorContains('broken');
    }

    public static function provideOperationNamedExportStopsTheRegistry(): array
    {
        $entry = [
            'name' => 'export',
            'classes' => [OperationRecord::class],
            'can' => 'canEdit',
            'handler' => RetitleHandler::class,
        ];
        return [
            'record operation' => [
                'entry' => $entry,
            ],
            'collection operation' => [
                'entry' => array_merge($entry, ['handler' => TallyHandler::class, 'collection' => true]),
            ],
        ];
    }

    #[DataProvider('provideOperationNamedExportStopsTheRegistry')]
    public function testOperationNamedExportStopsTheRegistry(array $entry): void
    {
        $this->expectProbeLog('error', '/export/');
        Config::modify()->set(OperationRegistry::class, 'operations', [$entry]);
        $this->actAs('administrator');
        $response = $this->send('GET', 'admin/api', null, 'api-root');
        $this->assertSingleError(500, 'server_error', $response);
        $this->assertProbeErrorContains('export');
    }

    public static function provideUnknownOperationIsNotFound(): array
    {
        return [
            'unknown record operation' => [
                'url' => 'records/{First}:nope',
                'role' => 'editor',
            ],
            'record address with no operation' => [
                'url' => 'records/{First}',
                'role' => 'editor',
            ],
            'empty operation name' => [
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
            'unknown collection operation' => [
                'url' => 'records:nope',
                'role' => 'editor',
            ],
            'collection operation on a resource it does not cover' => [
                'url' => 'others:tally',
                'role' => 'editor',
            ],
        ];
    }

    #[DataProvider('provideUnknownOperationIsNotFound')]
    public function testUnknownOperationIsNotFound(string $url, string $role): void
    {
        $this->actAs($role);
        $response = $this->send('POST', $this->resolveUrl($url), ['Title' => 'Nope']);
        $this->assertSingleError(404, 'not_found', $response);
        $this->assertUnchanged();
        $this->assertSame(1, OperationOther::get()->count());
    }

    public static function provideOperationRoutesNeedLoginAndToken(): array
    {
        return [
            'anonymous on a record operation' => [
                'role' => 'anonymous',
                'url' => 'records/{First}:retitle',
                'withToken' => true,
                'status' => 401,
                'code' => 'unauthenticated',
            ],
            'editor without token on a record operation' => [
                'role' => 'editor',
                'url' => 'records/{First}:retitle',
                'withToken' => false,
                'status' => 403,
                'code' => 'invalid_csrf_token',
            ],
            'anonymous on a collection operation' => [
                'role' => 'anonymous',
                'url' => 'records:tally',
                'withToken' => true,
                'status' => 401,
                'code' => 'unauthenticated',
            ],
            'editor without token on a collection operation' => [
                'role' => 'editor',
                'url' => 'records:tally',
                'withToken' => false,
                'status' => 403,
                'code' => 'invalid_csrf_token',
            ],
        ];
    }

    #[DataProvider('provideOperationRoutesNeedLoginAndToken')]
    public function testOperationRoutesNeedLoginAndToken(string $role, string $url, bool $withToken, int $status, string $code): void
    {
        $this->actAs($role);
        $url = $this->resolveUrl($url);
        $body = ['Title' => 'Nope'];
        $response = $withToken ? $this->send('POST', $url, $body) : $this->apiRequest('POST', $url, 'record', $body);
        $this->assertSingleError($status, $code, $response);
        $this->assertUnchanged();
        $this->assertSame(1, OperationOther::get()->count());
    }

    public function testResourceWithOneCreatableClassTakesACreateWithNoClassName(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', OperationCoreTest::BASE . 'others', ['Title' => 'Created']);
        $this->assertStatus(201, $response);
        $body = $this->decode($response);
        $this->assertSame(OperationOther::class, $body['meta']['className']);
        $this->assertSame('Created', $body['Title']);
        $this->assertStringEndsWith('admin/api/operation-test/others/' . $body['ID'], $response->getHeader('Location'));
    }
}
