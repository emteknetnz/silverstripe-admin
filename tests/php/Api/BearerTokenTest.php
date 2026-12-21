<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ApiToken;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\SudoModeTest\SudoFreeRecord;
use SilverStripe\Admin\Tests\Api\SudoModeTest\SudoRecord;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Member;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;

class BearerTokenTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        SudoRecord::class,
        SudoFreeRecord::class,
    ];

    private const PASSWORD = 'Sudo-Pass-2026!x';

    private const TOKENS = 'admin/api/framework/tokens';

    private const SUDO = 'admin/api/framework/sudo-mode';

    private const ROLE_EMAILS = [
        'administrator' => 'jig-admin@example.com',
        'editor' => 'jig-editor@example.com',
        'viewer' => 'jig-viewer@example.com',
        'no-permissions' => 'jig-none@example.com',
    ];

    private SudoFreeRecord $free;

    private SudoRecord $sudoRecord;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => SudoRecord::class, 'module' => 'sudo-test', 'name' => 'records'],
            ['class' => SudoFreeRecord::class, 'module' => 'sudo-test', 'name' => 'free-records'],
        ]);
        $this->sudoRecord = SudoRecord::create(['Title' => 'One']);
        $this->sudoRecord->write();
        $this->free = SudoFreeRecord::create(['Title' => 'One']);
        $this->free->write();
        DBDatetime::set_mock_now('2026-01-15 10:00:00');
    }

    protected function tearDown(): void
    {
        DBDatetime::clear_mock_now();
        parent::tearDown();
    }

    private function freeUrl(): string
    {
        return 'admin/api/sudo-test/free-records/' . $this->free->ID;
    }

    private function sudoRecordUrl(): string
    {
        return 'admin/api/sudo-test/records/' . $this->sudoRecord->ID;
    }

    private function storedTitle(): ?string
    {
        return SudoFreeRecord::get()->byID($this->free->ID)?->Title;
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
        if ($field !== null) {
            $this->assertSame($field, $errors[0]['field']);
        }
    }

    private function memberOf(string $role): Member
    {
        $this->actAs($role);
        return Member::get()->find('Email', BearerTokenTest::ROLE_EMAILS[$role]);
    }

    /**
     * @return array{id: int, secret: string, token: string}
     */
    private function madeToken(string $role, string $expires = '2026-02-14 10:00:00', string $name = 'made'): array
    {
        $secret = bin2hex(random_bytes(32));
        $row = ApiToken::create([
            'MemberID' => $this->memberOf($role)->ID,
            'Name' => $name,
            'SecretHash' => hash('sha256', $secret),
            'Expires' => $expires,
        ]);
        $row->write();
        return ['id' => (int) $row->ID, 'secret' => $secret, 'token' => "$row->ID.$secret"];
    }

    private function setCsrf(): void
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
    }

    private function sessionRequest(string $method, string $url, array|null $body = null, string $schema = 'record'): HTTPResponse
    {
        $this->setCsrf();
        return $this->apiRequest($method, $url, $schema, $body, ['X-SecurityID' => 'jig-token']);
    }

    private function bearer(
        string $method,
        string $url,
        string $token,
        array|null $body = null,
        string $schema = 'record',
        array $headers = []
    ): HTTPResponse {
        return $this->apiRequest($method, $url, $schema, $body, array_merge(['Authorization' => "Bearer $token"], $headers));
    }

    private function activateSudoMode(): void
    {
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
    }

    public function testBearerTokenActsAsItsOwnerWithoutCsrfAndLeavesTheSessionAlone(): void
    {
        $made = $this->madeToken('administrator');
        $this->actAs('anonymous');
        $response = $this->bearer('PATCH', $this->freeUrl(), $made['token'], ['Title' => 'Changed']);
        $this->assertStatus(200, $response);
        $this->assertSame('Changed', $this->decode($response)['Title']);
        $this->assertSame('Changed', $this->storedTitle());
    }

    public function testTheTokenOwnersRightsApplyNotTheSessionUsers(): void
    {
        $viewer = $this->madeToken('viewer');
        $none = $this->madeToken('no-permissions');
        $this->actAs('administrator');
        $this->assertSingleError(403, 'forbidden', $this->bearer('PATCH', $this->freeUrl(), $viewer['token'], ['Title' => 'No']));
        $this->assertSame('One', $this->storedTitle());
        $this->assertSingleError(404, 'not_found', $this->bearer('GET', $this->freeUrl(), $none['token']));
        $get = $this->bearer('GET', $this->freeUrl(), $viewer['token']);
        $this->assertStatus(200, $get);
        $this->assertSame('One', $this->decode($get)['Title']);
        $session = $this->sessionRequest('PATCH', $this->freeUrl(), ['Title' => 'Session']);
        $this->assertStatus(200, $session);
        $this->assertSame('Session', $this->storedTitle());
    }

    public static function provideInvalidTokenIsRejected(): array
    {
        return [
            'empty' => ['header' => 'Bearer '],
            'no dot' => ['header' => 'Bearer abc'],
            'id not a number' => ['header' => 'Bearer x.{SECRET}'],
            'unknown id' => ['header' => 'Bearer 999999.' . str_repeat('a', 64)],
            'wrong secret' => ['header' => 'Bearer {ID}.' . str_repeat('b', 64)],
            'secret not hex' => ['header' => 'Bearer {ID}.' . str_repeat('z', 64)],
            'extra part' => ['header' => 'Bearer {TOKEN}.extra'],
            'other scheme' => ['header' => 'Basic dXNlcjpwYXNz'],
        ];
    }

    #[DataProvider('provideInvalidTokenIsRejected')]
    public function testInvalidTokenIsRejected(string $header): void
    {
        $made = $this->madeToken('administrator');
        $header = strtr($header, ['{ID}' => (string) $made['id'], '{SECRET}' => $made['secret'], '{TOKEN}' => $made['token']]);
        foreach (['anonymous', 'administrator'] as $role) {
            $this->actAs($role);
            $response = $this->apiRequest('GET', 'admin/api', 'api-root', null, ['Authorization' => $header]);
            $this->assertSingleError(401, 'invalid_token', $response);
        }
    }

    public function testInvalidTokenNeverFallsBackToSession(): void
    {
        $expired = $this->madeToken('administrator', '2026-01-15 09:00:00');
        $this->actAs('administrator');
        $this->setCsrf();
        $this->assertSingleError(401, 'invalid_token', $this->bearer('GET', $this->freeUrl(), $expired['token']));
        $patch = $this->bearer('PATCH', $this->freeUrl(), $expired['token'], ['Title' => 'Fallback'], 'record', ['X-SecurityID' => 'jig-token']);
        $this->assertSingleError(401, 'invalid_token', $patch);
        $this->assertSame('One', $this->storedTitle());
    }

    public function testPostTokensCreatesATokenAndShowsItOnce(): void
    {
        $administrator = $this->memberOf('administrator');
        $this->activateSudoMode();
        $response = $this->sessionRequest('POST', BearerTokenTest::TOKENS, ['name' => 'ci'], 'api-token');
        $this->assertStatus(201, $response);
        $this->assertStringContainsString('no-store', $response->getHeader('Cache-Control'));
        $body = $this->decode($response);
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(['ID', 'expires', 'name', 'token'], $keys);
        $this->assertSame('ci', $body['name']);
        $this->assertSame('2026-02-14 10:00:00', $body['expires']);
        $this->assertSame(1, preg_match('/^(\d+)\.([0-9a-f]{64})$/', $body['token'], $matches));
        $this->assertSame((string) $body['ID'], $matches[1]);
        $row = ApiToken::get()->byID($body['ID']);
        $this->assertNotNull($row);
        $this->assertSame($administrator->ID, (int) $row->MemberID);
        $this->assertSame('ci', $row->Name);
        $this->assertSame(hash('sha256', $matches[2]), $row->SecretHash);
        $this->assertNotSame($matches[2], $row->SecretHash);
        $second = $this->sessionRequest('POST', BearerTokenTest::TOKENS, ['name' => 'ci'], 'api-token');
        $this->assertStatus(201, $second);
        $this->assertNotSame($body['token'], $this->decode($second)['token']);
    }

    public function testCreatedTokenWorksAsABearerToken(): void
    {
        $this->actAs('administrator');
        $this->activateSudoMode();
        $created = $this->sessionRequest('POST', BearerTokenTest::TOKENS, ['name' => 'ci'], 'api-token');
        $this->assertStatus(201, $created);
        $this->actAs('anonymous');
        $response = $this->bearer('PATCH', $this->freeUrl(), $this->decode($created)['token'], ['Title' => 'By token']);
        $this->assertStatus(200, $response);
        $this->assertSame('By token', $this->storedTitle());
    }

    public static function providePostTokensValidatesNameAndLifetime(): array
    {
        return [
            'name 1 char' => [
                'body' => ['name' => 'a'],
                'status' => 201,
                'field' => null,
                'expires' => '2026-02-14 10:00:00',
            ],
            'name 100 chars' => [
                'body' => ['name' => str_repeat('a', 100)],
                'status' => 201,
                'field' => null,
                'expires' => '2026-02-14 10:00:00',
            ],
            'name 100 multibyte chars' => [
                'body' => ['name' => str_repeat('é', 100)],
                'status' => 201,
                'field' => null,
                'expires' => '2026-02-14 10:00:00',
            ],
            'name empty' => ['body' => ['name' => ''], 'status' => 422, 'field' => 'name', 'expires' => null],
            'name 101 chars' => [
                'body' => ['name' => str_repeat('a', 101)],
                'status' => 422,
                'field' => 'name',
                'expires' => null,
            ],
            'name missing' => ['body' => ['lifetime' => 3600], 'status' => 422, 'field' => 'name', 'expires' => null],
            'name not a string' => ['body' => ['name' => 5], 'status' => 422, 'field' => 'name', 'expires' => null],
            'lifetime 60' => [
                'body' => ['name' => 'a', 'lifetime' => 60],
                'status' => 201,
                'field' => null,
                'expires' => '2026-01-15 10:01:00',
            ],
            'lifetime 31536000' => [
                'body' => ['name' => 'a', 'lifetime' => 31536000],
                'status' => 201,
                'field' => null,
                'expires' => '2027-01-15 10:00:00',
            ],
            'lifetime 59' => [
                'body' => ['name' => 'a', 'lifetime' => 59],
                'status' => 422,
                'field' => 'lifetime',
                'expires' => null,
            ],
            'lifetime 31536001' => [
                'body' => ['name' => 'a', 'lifetime' => 31536001],
                'status' => 422,
                'field' => 'lifetime',
                'expires' => null,
            ],
            'lifetime string' => [
                'body' => ['name' => 'a', 'lifetime' => '3600'],
                'status' => 422,
                'field' => 'lifetime',
                'expires' => null,
            ],
            'lifetime fraction' => [
                'body' => ['name' => 'a', 'lifetime' => 3600.5],
                'status' => 422,
                'field' => 'lifetime',
                'expires' => null,
            ],
        ];
    }

    #[DataProvider('providePostTokensValidatesNameAndLifetime')]
    public function testPostTokensValidatesNameAndLifetime(array $body, int $status, ?string $field, ?string $expires): void
    {
        $this->actAs('administrator');
        $this->activateSudoMode();
        $response = $this->sessionRequest('POST', BearerTokenTest::TOKENS, $body, 'api-token');
        if ($status === 201) {
            $this->assertStatus(201, $response);
            $this->assertSame($expires, $this->decode($response)['expires']);
            return;
        }
        $this->assertSingleError(422, 'validation_failed', $response, $field);
        $this->assertSame(0, ApiToken::get()->count());
    }

    public static function providePostTokensRefusesAnotherKey(): array
    {
        return [
            'scope' => ['body' => ['name' => 'ci', 'scope' => 'all'], 'field' => 'scope'],
            'member id' => ['body' => ['name' => 'ci', 'MemberID' => 1], 'field' => 'MemberID'],
        ];
    }

    #[DataProvider('providePostTokensRefusesAnotherKey')]
    public function testPostTokensRefusesAnotherKey(array $body, string $field): void
    {
        $this->actAs('administrator');
        $this->activateSudoMode();
        $response = $this->sessionRequest('POST', BearerTokenTest::TOKENS, $body, 'api-token');
        $this->assertSingleError(422, 'field_not_writable', $response, $field);
        $this->assertSame(0, ApiToken::get()->count());
    }

    public function testATokenIsValidUntilItsExpiryTimeAndNotAtIt(): void
    {
        $later = $this->madeToken('administrator', '2026-01-15 10:00:01');
        $now = $this->madeToken('administrator', '2026-01-15 10:00:00');
        $this->actAs('anonymous');
        $this->assertStatus(200, $this->bearer('GET', $this->freeUrl(), $later['token']));
        $this->assertSingleError(401, 'invalid_token', $this->bearer('GET', $this->freeUrl(), $now['token']));
        DBDatetime::set_mock_now('2026-01-15 10:00:01');
        $this->assertSingleError(401, 'invalid_token', $this->bearer('GET', $this->freeUrl(), $later['token']));
    }

    public function testATokenOfAMemberWhoCannotLogInIsInvalid(): void
    {
        $made = $this->madeToken('administrator');
        $member = $this->memberOf('administrator');
        $member->LockedOutUntil = '2026-01-15 11:00:00';
        $member->write();
        $this->actAs('anonymous');
        $this->assertSingleError(401, 'invalid_token', $this->bearer('GET', $this->freeUrl(), $made['token']));
        $member->LockedOutUntil = null;
        $member->write();
        $this->assertStatus(200, $this->bearer('GET', $this->freeUrl(), $made['token']));
    }

    public function testABearerRequestNeverHasSudoMode(): void
    {
        $made = $this->madeToken('administrator');
        $this->actAs('administrator');
        $this->activateSudoMode();
        $this->assertSingleError(403, 'sudo_required', $this->bearer('PATCH', $this->sudoRecordUrl(), $made['token'], ['Title' => 'No']));
        $this->assertSame('One', SudoRecord::get()->byID($this->sudoRecord->ID)->Title);
        $bearer = $this->bearer('GET', BearerTokenTest::SUDO, $made['token'], null, 'sudo-mode');
        $this->assertStatus(200, $bearer);
        $this->assertSame(['active' => false], $this->decode($bearer));
        $session = $this->sessionRequest('GET', BearerTokenTest::SUDO, null, 'sudo-mode');
        $this->assertStatus(200, $session);
        $this->assertSame(['active' => true], $this->decode($session));
    }

    public function testATokenCannotMakeSudoModeOrAToken(): void
    {
        $this->actAs('administrator');
        $member = Member::get()->find('Email', BearerTokenTest::ROLE_EMAILS['administrator']);
        $member->Password = BearerTokenTest::PASSWORD;
        $member->write();
        $made = $this->madeToken('administrator');
        $this->activateSudoMode();
        $this->setCsrf();
        $sudo = $this->bearer('POST', BearerTokenTest::SUDO, $made['token'], ['password' => BearerTokenTest::PASSWORD]);
        $this->assertSingleError(403, 'session_required', $sudo);
        $create = $this->bearer('POST', BearerTokenTest::TOKENS, $made['token'], ['name' => 'ci'], 'api-token');
        $this->assertSingleError(403, 'session_required', $create);
        $withCsrf = $this->bearer('POST', BearerTokenTest::TOKENS, $made['token'], ['name' => 'ci'], 'api-token', ['X-SecurityID' => 'jig-token']);
        $this->assertSingleError(403, 'session_required', $withCsrf);
        $this->assertSame(1, ApiToken::get()->count());
    }

    public function testPostTokensNeedsASessionTheCsrfHeaderAndSudoMode(): void
    {
        $body = ['name' => 'ci'];
        $this->actAs('anonymous');
        $this->assertSingleError(401, 'unauthenticated', $this->sessionRequest('POST', BearerTokenTest::TOKENS, $body, 'api-token'));
        $this->actAs('administrator');
        $this->assertSingleError(403, 'sudo_required', $this->sessionRequest('POST', BearerTokenTest::TOKENS, $body, 'api-token'));
        $this->assertSingleError(403, 'sudo_required', $this->sessionRequest('POST', BearerTokenTest::TOKENS, ['name' => ''], 'api-token'));
        $this->activateSudoMode();
        $this->setCsrf();
        $noHeader = $this->apiRequest('POST', BearerTokenTest::TOKENS, 'api-token', $body);
        $this->assertSingleError(403, 'invalid_csrf_token', $noHeader);
        $this->assertSame(0, ApiToken::get()->count());
    }

    public function testGetTokensListsTheCurrentUsersTokensAndNoSecret(): void
    {
        $one = $this->madeToken('administrator', '2026-02-14 10:00:00', 'one');
        $two = $this->madeToken('administrator', '2026-03-01 12:30:00', 'two');
        $other = $this->madeToken('editor', '2026-02-14 10:00:00', 'other');
        $this->actAs('administrator');
        $response = $this->sessionRequest('GET', BearerTokenTest::TOKENS, null, 'api-token-list');
        $this->assertStatus(200, $response);
        $this->assertSame(['items'], array_keys($this->decode($response)));
        $this->assertEqualsCanonicalizing(
            [
                ['ID' => $one['id'], 'name' => 'one', 'expires' => '2026-02-14 10:00:00'],
                ['ID' => $two['id'], 'name' => 'two', 'expires' => '2026-03-01 12:30:00'],
            ],
            $this->decode($response)['items']
        );
        foreach ([$one, $two] as $made) {
            $this->assertStringNotContainsString($made['secret'], (string) $response->getBody());
            $this->assertStringNotContainsString(hash('sha256', $made['secret']), (string) $response->getBody());
        }
        $this->actAs('anonymous');
        $bearer = $this->bearer('GET', BearerTokenTest::TOKENS, $other['token'], null, 'api-token-list');
        $this->assertStatus(200, $bearer);
        $this->assertSame(
            [['ID' => $other['id'], 'name' => 'other', 'expires' => '2026-02-14 10:00:00']],
            $this->decode($bearer)['items']
        );
        $this->assertSingleError(401, 'unauthenticated', $this->apiRequest('GET', BearerTokenTest::TOKENS, 'api-token-list'));
    }

    public function testDeleteTokensRevokesTheToken(): void
    {
        $made = $this->madeToken('administrator');
        $this->actAs('administrator');
        $response = $this->sessionRequest('DELETE', BearerTokenTest::TOKENS . '/' . $made['id']);
        $this->assertStatus(204, $response);
        $this->assertSame('', (string) $response->getBody());
        $this->assertNull(ApiToken::get()->byID($made['id']));
        $this->actAs('anonymous');
        $this->assertSingleError(401, 'invalid_token', $this->bearer('GET', $this->freeUrl(), $made['token']));
    }

    public static function provideDeleteTokensRefusesAnotherUsersTokenAndAnUnknownID(): array
    {
        return [
            'another users token' => ['target' => '{ID}'],
            'unknown id' => ['target' => '999999'],
            'not a number' => ['target' => 'abc'],
        ];
    }

    #[DataProvider('provideDeleteTokensRefusesAnotherUsersTokenAndAnUnknownID')]
    public function testDeleteTokensRefusesAnotherUsersTokenAndAnUnknownID(string $target): void
    {
        $editor = $this->madeToken('editor');
        $this->actAs('administrator');
        $response = $this->sessionRequest('DELETE', BearerTokenTest::TOKENS . '/' . str_replace('{ID}', (string) $editor['id'], $target));
        $this->assertSingleError(404, 'not_found', $response);
        $this->assertNotNull(ApiToken::get()->byID($editor['id']));
    }

    public function testDeleteTokensKeepsTheCsrfRuleForASession(): void
    {
        $made = $this->madeToken('administrator');
        $this->actAs('administrator');
        $this->setCsrf();
        $url = BearerTokenTest::TOKENS . '/' . $made['id'];
        $this->assertSingleError(403, 'invalid_csrf_token', $this->apiRequest('DELETE', $url, 'record'));
        $this->assertNotNull(ApiToken::get()->byID($made['id']));
        $this->assertStatus(204, $this->bearer('DELETE', $url, $made['token']));
        $this->assertNull(ApiToken::get()->byID($made['id']));
    }

    public static function provideOtherMethodsOnTheTokenRoutesAreNotFound(): array
    {
        return [
            'patch collection' => ['method' => 'PATCH', 'url' => 'admin/api/framework/tokens', 'body' => ['name' => 'x']],
            'get item' => ['method' => 'GET', 'url' => 'admin/api/framework/tokens/{ID}', 'body' => null],
            'patch item' => ['method' => 'PATCH', 'url' => 'admin/api/framework/tokens/{ID}', 'body' => ['name' => 'x']],
            'get item with extra segment' => ['method' => 'GET', 'url' => 'admin/api/framework/tokens/{ID}/extra', 'body' => null],
        ];
    }

    #[DataProvider('provideOtherMethodsOnTheTokenRoutesAreNotFound')]
    public function testOtherMethodsOnTheTokenRoutesAreNotFound(string $method, string $url, ?array $body): void
    {
        $made = $this->madeToken('administrator');
        $this->actAs('administrator');
        $response = $this->sessionRequest($method, str_replace('{ID}', (string) $made['id'], $url), $body);
        $this->assertSingleError(404, 'not_found', $response);
    }

    public function testNoAuthorizationHeaderKeepsTheSessionPath(): void
    {
        $this->actAs('administrator');
        $this->assertStatus(200, $this->sessionRequest('PATCH', $this->freeUrl(), ['Title' => 'Session']));
        $this->assertSame('Session', $this->storedTitle());
        $this->actAs('anonymous');
        $this->assertSingleError(401, 'unauthenticated', $this->apiRequest('GET', $this->freeUrl(), 'record'));
    }
}
