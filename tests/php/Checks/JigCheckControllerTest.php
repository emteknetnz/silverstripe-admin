<?php

namespace SilverStripe\Admin\Tests\Checks;

use InvalidArgumentException;
use LogicException;
use PHPUnit\Framework\AssertionFailedError;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Admin\Tests\Contract\ContractTestController;
use SilverStripe\Admin\Tests\Contract\ContractValidator;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Kernel;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;
use SilverStripe\Security\Security;
use SilverStripe\Versioned\Versioned;

class JigCheckControllerTest extends ApiTestCase
{
    protected static $fixture_file = 'JigCheckControllerTest.yml';

    protected static $extra_dataobjects = [JigCheckRecord::class];

    private string|false $originalSabotage = false;

    protected function setUp(): void
    {
        parent::setUp();
        Director::config()->set('rules', [
            'jig-check' => JigCheckController::class,
            'contract-test' => ContractTestController::class,
        ]);
        $this->originalSabotage = getenv('SS_JIG_SABOTAGE');
        putenv('SS_JIG_SABOTAGE');
    }

    protected function tearDown(): void
    {
        putenv($this->originalSabotage === false ? 'SS_JIG_SABOTAGE' : 'SS_JIG_SABOTAGE=' . $this->originalSabotage);
        parent::tearDown();
    }

    private function firstID(): int
    {
        return $this->idFromFixture(JigCheckRecord::class, 'first');
    }

    private function resolveID(string $id): string
    {
        return $id === 'first' ? (string) $this->firstID() : $id;
    }

    private function firstShape(): array
    {
        return ['id' => $this->firstID(), 'title' => 'First record', 'content' => 'First content', 'code' => 'code-one'];
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function stageRecord(string $stage): ?JigCheckRecord
    {
        return Versioned::get_by_stage(JigCheckRecord::class, $stage)->byID($this->firstID());
    }

    private function assertErrorCode(int $status, string $code, HTTPResponse $response): void
    {
        $this->assertSame($status, $response->getStatusCode());
        $this->assertSame($code, $this->decode($response)['errors'][0]['code']);
    }

    public static function provideListShowsEveryRecordToViewingRoles(): array
    {
        return [
            'administrator' => ['role' => 'administrator'],
            'editor' => ['role' => 'editor'],
            'viewer' => ['role' => 'viewer'],
        ];
    }

    #[DataProvider('provideListShowsEveryRecordToViewingRoles')]
    public function testListShowsEveryRecordToViewingRoles(string $role): void
    {
        $this->actAs($role);
        $response = $this->apiGet('jig-check/records', 'test:jig-check-list');
        $this->assertSame(200, $response->getStatusCode());
        $items = $this->decode($response)['items'];
        $this->assertCount(2, $items);
        $titles = array_column($items, 'title');
        sort($titles);
        $this->assertSame(['First record', 'Second record'], $titles);
        $first = array_values(array_filter($items, fn (array $item) => $item['title'] === 'First record'))[0];
        $this->assertSame($this->firstShape(), $first);
    }

    public function testListIsEmptyForMemberWhoMayViewNothing(): void
    {
        $this->actAs('no-permissions');
        $response = $this->apiGet('jig-check/records', 'test:jig-check-list');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['items' => []], $this->decode($response));
    }

    public static function provideAnonymousIsUnauthenticated(): array
    {
        return [
            'list' => [
                'method' => 'GET',
                'url' => 'jig-check/records',
                'schema' => 'test:jig-check-list',
                'body' => null,
                'writesLive' => false,
            ],
            'one' => [
                'method' => 'GET',
                'url' => 'jig-check/records/{id}',
                'schema' => 'test:jig-check-record',
                'body' => null,
                'writesLive' => false,
            ],
            'patch' => [
                'method' => 'PATCH',
                'url' => 'jig-check/records/{id}',
                'schema' => 'test:jig-check-record',
                'body' => ['title' => 'Changed'],
                'writesLive' => false,
            ],
            'publish' => [
                'method' => 'POST',
                'url' => 'jig-check/records/{id}/publish',
                'schema' => 'test:jig-check-record',
                'body' => null,
                'writesLive' => true,
            ],
        ];
    }

    #[DataProvider('provideAnonymousIsUnauthenticated')]
    public function testAnonymousIsUnauthenticated(
        string $method,
        string $url,
        string $schema,
        ?array $body,
        bool $writesLive
    ): void {
        $this->actAs('anonymous');
        $response = $this->apiRequest($method, str_replace('{id}', (string) $this->firstID(), $url), $schema, $body, writesLive: $writesLive);
        $this->assertErrorCode(401, 'unauthenticated', $response);
        $this->assertSame('First record', $this->stageRecord(Versioned::DRAFT)->Title);
    }

    public static function provideOneRecord(): array
    {
        return [
            'administrator' => ['role' => 'administrator', 'id' => 'first', 'status' => 200, 'code' => null],
            'editor' => ['role' => 'editor', 'id' => 'first', 'status' => 200, 'code' => null],
            'viewer' => ['role' => 'viewer', 'id' => 'first', 'status' => 200, 'code' => null],
            'no-permissions' => ['role' => 'no-permissions', 'id' => 'first', 'status' => 403, 'code' => 'forbidden'],
            'missing' => ['role' => 'administrator', 'id' => '999999', 'status' => 404, 'code' => 'not_found'],
        ];
    }

    #[DataProvider('provideOneRecord')]
    public function testOneRecord(string $role, string $id, int $status, ?string $code): void
    {
        $this->actAs($role);
        $response = $this->apiGet('jig-check/records/' . $this->resolveID($id), 'test:jig-check-record');
        $this->assertSame($status, $response->getStatusCode());
        if ($code === null) {
            $this->assertSame($this->firstShape(), $this->decode($response));
        } else {
            $this->assertErrorCode($status, $code, $response);
        }
    }

    public static function providePatchWritesTheDraftOnly(): array
    {
        return [
            'administrator' => ['role' => 'administrator'],
            'editor' => ['role' => 'editor'],
        ];
    }

    #[DataProvider('providePatchWritesTheDraftOnly')]
    public function testPatchWritesTheDraftOnly(string $role): void
    {
        $this->actAs($role);
        $response = $this->apiPatch('jig-check/records/' . $this->firstID(), 'test:jig-check-record', ['title' => 'Changed title']);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(array_merge($this->firstShape(), ['title' => 'Changed title']), $this->decode($response));
        $this->assertSame('Changed title', $this->stageRecord(Versioned::DRAFT)->Title);
        $this->assertNull($this->stageRecord(Versioned::LIVE));
    }

    public function testPatchIgnoresOtherKeys(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch(
            'jig-check/records/' . $this->firstID(),
            'test:jig-check-record',
            ['content' => 'New content', 'code' => 'hacked', 'id' => 999999, 'Title' => 'Upper']
        );
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(array_merge($this->firstShape(), ['content' => 'New content']), $this->decode($response));
        $draft = $this->stageRecord(Versioned::DRAFT);
        $this->assertSame('code-one', $draft->Code);
        $this->assertSame('First record', $draft->Title);
        $this->assertSame(2, JigCheckRecord::get()->count());
    }

    public static function providePatchIsRefused(): array
    {
        return [
            'viewer' => ['role' => 'viewer', 'id' => 'first', 'status' => 403, 'code' => 'forbidden'],
            'no-permissions' => ['role' => 'no-permissions', 'id' => 'first', 'status' => 403, 'code' => 'forbidden'],
            'missing' => ['role' => 'administrator', 'id' => '999999', 'status' => 404, 'code' => 'not_found'],
        ];
    }

    #[DataProvider('providePatchIsRefused')]
    public function testPatchIsRefused(string $role, string $id, int $status, string $code): void
    {
        $this->actAs($role);
        $response = $this->apiPatch('jig-check/records/' . $this->resolveID($id), 'test:jig-check-record', ['title' => 'Changed']);
        $this->assertErrorCode($status, $code, $response);
        $this->assertSame('First record', $this->stageRecord(Versioned::DRAFT)->Title);
    }

    public function testPatchWithBodyThatIsNotJson(): void
    {
        $this->actAs('editor');
        $response = $this->mainSession->sendRequest(
            'PATCH',
            'jig-check/records/' . $this->firstID(),
            [],
            ['Content-Type' => 'application/json', 'Accept' => 'application/json'],
            null,
            '{not json'
        );
        $this->assertSame(400, $response->getStatusCode());
        $this->assertMatchesContract((string) $response->getBody(), 'error');
        $this->assertSame('invalid_json', $this->decode($response)['errors'][0]['code']);
        $this->assertSame('First record', $this->stageRecord(Versioned::DRAFT)->Title);
    }

    public function testAdministratorPublishes(): void
    {
        $this->actAs('administrator');
        $response = $this->apiPost('jig-check/records/' . $this->firstID() . '/publish', 'test:jig-check-record', writesLive: true);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->firstShape(), $this->decode($response));
        $live = $this->stageRecord(Versioned::LIVE);
        $this->assertNotNull($live);
        $this->assertSame('First record', $live->Title);
    }

    public static function providePublishIsRefused(): array
    {
        return [
            'editor' => ['role' => 'editor', 'id' => 'first', 'status' => 403, 'code' => 'forbidden'],
            'viewer' => ['role' => 'viewer', 'id' => 'first', 'status' => 403, 'code' => 'forbidden'],
            'no-permissions' => ['role' => 'no-permissions', 'id' => 'first', 'status' => 403, 'code' => 'forbidden'],
            'missing' => ['role' => 'administrator', 'id' => '999999', 'status' => 404, 'code' => 'not_found'],
        ];
    }

    #[DataProvider('providePublishIsRefused')]
    public function testPublishIsRefused(string $role, string $id, int $status, string $code): void
    {
        $this->actAs($role);
        $response = $this->apiPost('jig-check/records/' . $this->resolveID($id) . '/publish', 'test:jig-check-record', writesLive: true);
        $this->assertErrorCode($status, $code, $response);
        $this->assertNull($this->stageRecord(Versioned::LIVE));
    }

    public function testMutateChangesCode(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch(
            'jig-check/records/' . $this->firstID() . '?mutate=1',
            'test:jig-check-record',
            ['title' => 'First record', 'content' => 'First content']
        );
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertIsString($body['code']);
        $this->assertNotSame('code-one', $body['code']);
        $this->assertSame($body['code'], $this->stageRecord(Versioned::DRAFT)->Code);
        $this->assertSame('First record', $body['title']);
        $this->assertSame('First content', $body['content']);
    }

    public function testMatrixGuardBreakAllowsWhatTheGuardsDeny(): void
    {
        putenv('SS_JIG_SABOTAGE=matrix-guard');
        $this->actAs('no-permissions');
        $response = $this->apiGet('jig-check/records/' . $this->firstID(), 'test:jig-check-record');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('First record', $this->decode($response)['title']);
        $this->actAs('viewer');
        $response = $this->apiPatch('jig-check/records/' . $this->firstID(), 'test:jig-check-record', ['title' => 'Sabotaged']);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Sabotaged', $this->decode($response)['title']);
        $this->actAs('editor');
        $response = $this->apiPost('jig-check/records/' . $this->firstID() . '/publish', 'test:jig-check-record', writesLive: true);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertNotNull($this->stageRecord(Versioned::LIVE));
    }

    public function testSabotageIsOnReadsTheCommaListInDevOnly(): void
    {
        $this->assertFalse(Sabotage::isOn('matrix-guard'));
        putenv('SS_JIG_SABOTAGE=table-check,matrix-guard');
        $this->assertTrue(Sabotage::isOn('matrix-guard'));
        $this->assertTrue(Sabotage::isOn('table-check'));
        $this->assertFalse(Sabotage::isOn('round-trip'));
        $this->assertFalse(Sabotage::isOn('matrix'));
        $kernel = Injector::inst()->get(Kernel::class);
        try {
            $kernel->setEnvironment('live');
            $this->assertFalse(Sabotage::isOn('matrix-guard'));
        } finally {
            $kernel->setEnvironment('dev');
        }
        putenv('SS_JIG_SABOTAGE=');
        $this->assertFalse(Sabotage::isOn('matrix-guard'));
    }

    public function testRouteSourcesHoldTheFourRoutes(): void
    {
        $this->assertSame([JigCheckRoutes::class], RouteSources::config()->get('sources'));
        $routes = RouteSources::all();
        $this->assertSame(JigCheckRoutes::routes(), $routes);
        $labels = array_map(fn (array $route) => $route['method'] . ' ' . $route['template'], $routes);
        sort($labels);
        $this->assertSame([
            'GET /jig-check/records',
            'GET /jig-check/records/{id}',
            'PATCH /jig-check/records/{id}',
            'POST /jig-check/records/{id}/publish',
        ], $labels);
        foreach ($routes as $route) {
            $label = $route['method'] . ' ' . $route['template'];
            $keys = array_keys($route);
            sort($keys);
            $isList = $label === 'GET /jig-check/records';
            $this->assertSame(
                $isList ? ['body', 'list', 'method', 'schema', 'template', 'writesLive'] : ['body', 'method', 'schema', 'template', 'writesLive'],
                $keys
            );
            if ($isList) {
                $this->assertTrue($route['list']);
            }
            $this->assertSame($label === 'POST /jig-check/records/{id}/publish', $route['writesLive']);
            $this->assertSame(
                $label === 'GET /jig-check/records' ? 'test:jig-check-list' : 'test:jig-check-record',
                $route['schema']
            );
            if ($route['method'] === 'PATCH') {
                $this->assertIsArray($route['body']);
                $this->assertNotEmpty($route['body']);
                $this->assertSame([], array_diff(array_keys($route['body']), ['title', 'content']));
            } else {
                $this->assertNull($route['body']);
            }
        }
        RouteSources::config()->set('sources', []);
        $this->assertSame([], RouteSources::all());
    }

    public static function provideTestSchemaAcceptsValidData(): array
    {
        return [
            'record' => [
                'data' => ['id' => 1, 'title' => 'A', 'content' => 'B', 'code' => 'c'],
                'schema' => 'test:jig-check-record',
            ],
            'list with a record' => [
                'data' => ['items' => [['id' => 1, 'title' => 'A', 'content' => 'B', 'code' => 'c']]],
                'schema' => 'test:jig-check-list',
            ],
            'empty list' => [
                'data' => ['items' => []],
                'schema' => 'test:jig-check-list',
            ],
        ];
    }

    #[DataProvider('provideTestSchemaAcceptsValidData')]
    public function testTestSchemaAcceptsValidData(array $data, string $schema): void
    {
        $this->assertMatchesContract($data, $schema);
    }

    public function testTestSchemaRejectsInvalidData(): void
    {
        $validator = new ContractValidator();
        $extra = $validator->validate(['id' => 1, 'title' => 'A', 'content' => 'B', 'code' => 'c', 'extra' => 1], 'test:jig-check-record');
        $this->assertContains(['path' => '/', 'keyword' => 'additionalProperties'], array_map(
            fn (array $error) => ['path' => $error['path'], 'keyword' => $error['keyword']],
            $extra
        ));
        $this->assertContains(
            ['path' => '/', 'keyword' => 'required', 'message' => 'The required properties (code) are missing'],
            $validator->validate(['id' => 1, 'title' => 'A', 'content' => 'B'], 'test:jig-check-record')
        );
        $this->assertNotEmpty($validator->validate(['id' => '1', 'title' => 'A', 'content' => 'B', 'code' => 'c'], 'test:jig-check-record'));
    }

    public function testTestSchemaFailureNamesTheSchema(): void
    {
        $this->expectException(AssertionFailedError::class);
        $this->expectExceptionMessage('Data does not match contract schema "test:jig-check-record":');
        $this->assertMatchesContract(['id' => 1, 'title' => 'A', 'content' => 'B'], 'test:jig-check-record');
    }

    public function testUnknownTestSchemaThrows(): void
    {
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('no-such-schema');
        (new ContractValidator())->validate([], 'test:no-such-schema');
    }

    public function testContractSchemaNamesHoldNoTestSchemas(): void
    {
        foreach ((new ContractValidator())->getSchemaNames() as $name) {
            $this->assertStringStartsNotWith('test:', $name);
            $this->assertStringStartsNotWith('jig-check', $name);
        }
    }

    public function testErrorStatusIsValidatedAgainstErrorWhateverSchemaWasNamed(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPatch('jig-check/records/' . $this->firstID(), 'test:jig-check-record', ['title' => 'Changed']);
        $this->assertErrorCode(403, 'forbidden', $response);
    }

    public function testErrorStatusWithBodyThatIsNotTheEnvelopeFails(): void
    {
        $this->assertSame(200, $this->apiGet('contract-test?schema=ss-boot&sample=valid.empty-registry', 'ss-boot')->getStatusCode());
        $this->expectException(AssertionFailedError::class);
        $this->expectExceptionMessage('Data does not match contract schema "error":');
        $this->apiGet('contract-test?schema=ss-boot&sample=valid.empty-registry&status=422', 'ss-boot');
    }

    public static function provideActAsLogsInMemberWithRolePermissions(): array
    {
        return [
            'administrator' => [
                'role' => 'administrator',
                'granted' => ['ADMIN', 'CMS_ACCESS_CMSMain', 'EDIT_SITECONFIG'],
                'denied' => [],
            ],
            'editor' => [
                'role' => 'editor',
                'granted' => ['CMS_ACCESS_CMSMain', 'CMS_ACCESS_AssetAdmin', 'CMS_ACCESS_ReportAdmin', 'SITETREE_REORGANISE', 'EDIT_SITECONFIG'],
                'denied' => ['ADMIN'],
            ],
            'viewer' => [
                'role' => 'viewer',
                'granted' => ['CMS_ACCESS_CMSMain', 'CMS_ACCESS_AssetAdmin', 'CMS_ACCESS_ReportAdmin'],
                'denied' => ['ADMIN', 'SITETREE_REORGANISE', 'EDIT_SITECONFIG'],
            ],
            'no-permissions' => [
                'role' => 'no-permissions',
                'granted' => [],
                'denied' => ['ADMIN', 'CMS_ACCESS_CMSMain', 'CMS_ACCESS_AssetAdmin', 'CMS_ACCESS_ReportAdmin', 'SITETREE_REORGANISE', 'EDIT_SITECONFIG'],
            ],
        ];
    }

    #[DataProvider('provideActAsLogsInMemberWithRolePermissions')]
    public function testActAsLogsInMemberWithRolePermissions(string $role, array $granted, array $denied): void
    {
        $this->actAs($role);
        $member = Security::getCurrentUser();
        $this->assertInstanceOf(Member::class, $member);
        foreach ($granted as $code) {
            $this->assertTrue(Permission::checkMember($member, $code));
        }
        foreach ($denied as $code) {
            $this->assertFalse(Permission::checkMember($member, $code));
        }
        $this->actAs($role === 'viewer' ? 'editor' : 'viewer');
        $this->actAs($role);
        $this->assertSame($member->ID, Security::getCurrentUser()->ID);
    }

    public function testActAsAnonymousLogsOut(): void
    {
        $this->actAs('administrator');
        $this->actAs('anonymous');
        $this->assertNull(Security::getCurrentUser());
        $response = $this->apiGet('jig-check/records', 'test:jig-check-list');
        $this->assertErrorCode(401, 'unauthenticated', $response);
    }

    public static function provideRequestsSendTheRoleHeader(): array
    {
        return [
            'administrator' => ['role' => 'administrator'],
            'editor' => ['role' => 'editor'],
            'viewer' => ['role' => 'viewer'],
            'no-permissions' => ['role' => 'no-permissions'],
            'anonymous' => ['role' => 'anonymous'],
        ];
    }

    #[DataProvider('provideRequestsSendTheRoleHeader')]
    public function testRequestsSendTheRoleHeader(string $role): void
    {
        $this->actAs($role);
        $this->apiGet('jig-check/records', 'test:jig-check-list');
        $requests = array_values(array_filter(Probe::collected(), fn (array $line) => $line['type'] === 'request'));
        $this->assertNotEmpty($requests);
        $this->assertSame($role, end($requests)['role'] ?? null);
    }

    public function testActAsRefusesAnUnknownRole(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('superuser');
        $this->actAs('superuser');
    }
}
