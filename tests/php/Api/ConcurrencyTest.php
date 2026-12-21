<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\ConcurrencyTest\ConcurrencyRecord;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\SecurityToken;

class ConcurrencyTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        ConcurrencyRecord::class,
    ];

    private ConcurrencyRecord $a;

    private ConcurrencyRecord $b;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            [
                'class' => ConcurrencyRecord::class,
                'module' => 'concurrency-test',
                'name' => 'records',
                'variants' => ['settings' => ['method' => 'getSettingsFields']],
            ],
        ]);
        $this->a = ConcurrencyRecord::create(['Title' => 'Alpha', 'Summary' => 'First']);
        $this->a->write();
        $this->b = ConcurrencyRecord::create(['Title' => 'Beta', 'Summary' => 'Second']);
        $this->b->write();
    }

    private function send(
        string $method,
        string $url,
        array|object|null $body = null,
        array $headers = [],
        bool $withCsrf = true
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        if ($withCsrf) {
            $headers = array_merge(['X-SecurityID' => 'jig-token'], $headers);
        }
        return $this->apiRequest($method, $url, 'record', $body, $headers);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function recordUrl(ConcurrencyRecord|int|string $record, string $query = ''): string
    {
        $id = $record instanceof ConcurrencyRecord ? $record->ID : $record;
        return "admin/api/concurrency-test/records/$id$query";
    }

    private function currentToken(string $query = ''): string
    {
        $response = $this->send('GET', $this->recordUrl($this->a, $query));
        $this->assertStatus(200, $response);
        return $response->getHeader('ETag');
    }

    private function changeOutsideTheApi(): void
    {
        $this->a->Title = 'Changed outside';
        $this->a->write();
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response): void
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        $this->assertArrayNotHasKey('field', $errors[0]);
    }

    private function storedValue(string $column, ConcurrencyRecord $record): ?string
    {
        return ConcurrencyRecord::get()->byID($record->ID)?->$column;
    }

    public function testMatchingTokenPassesAndTokenFromBeforeTheSaveIsThenStale(): void
    {
        $this->actAs('administrator');
        $token = $this->currentToken();
        $first = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'Saved'], ['If-Match' => $token]);
        $this->assertStatus(200, $first);
        $this->assertSame('Saved', $this->decode($first)['Title']);
        $this->assertNotSame($token, $first->getHeader('ETag'));
        $second = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'Again'], ['If-Match' => $token]);
        $this->assertSingleError(412, 'edit_conflict', $second);
        $this->assertSame('Saved', $this->storedValue('Title', $this->a));
    }

    public function testStaleTokenIs412WithTheCurrentTokenAndNothingChanges(): void
    {
        $this->actAs('administrator');
        $stale = $this->currentToken();
        $this->changeOutsideTheApi();
        $current = $this->currentToken();
        $this->assertNotSame($stale, $current);
        $response = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'Mine'], ['If-Match' => $stale]);
        $this->assertSingleError(412, 'edit_conflict', $response);
        $this->assertSame($current, $response->getHeader('ETag'));
        $this->assertSame('Changed outside', $this->storedValue('Title', $this->a));
        $this->assertSame('Beta', $this->storedValue('Title', $this->b));
    }

    public function testIfMatchStarPassesForARecordThatExists(): void
    {
        $this->actAs('administrator');
        $this->changeOutsideTheApi();
        $response = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'Star'], ['If-Match' => '*']);
        $this->assertStatus(200, $response);
        $this->assertSame('Star', $this->storedValue('Title', $this->a));
        $missing = $this->send('PATCH', $this->recordUrl(999999), ['Title' => 'Star'], ['If-Match' => '*']);
        $this->assertSingleError(404, 'not_found', $missing);
    }

    public function testNoIfMatchPassesByDefault(): void
    {
        $this->actAs('administrator');
        $response = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'Plain']);
        $this->assertStatus(200, $response);
        $this->assertSame('Plain', $this->storedValue('Title', $this->a));
        $this->assertFalse(ApiController::config()->get('require_if_match'));
    }

    public function testRequireIfMatchMakesAMissingIfMatch428(): void
    {
        Config::modify()->set(ApiController::class, 'require_if_match', true);
        $this->actAs('administrator');
        $missing = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'No']);
        $this->assertSingleError(428, 'precondition_required', $missing);
        $this->assertSame('Alpha', $this->storedValue('Title', $this->a));
        $star = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'Star'], ['If-Match' => '*']);
        $this->assertStatus(200, $star);
        $this->assertSame('Star', $this->storedValue('Title', $this->a));
        $token = $this->currentToken();
        $current = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'Current'], ['If-Match' => $token]);
        $this->assertStatus(200, $current);
        $this->assertSame('Current', $this->storedValue('Title', $this->a));
    }

    public static function provideAccessChecksRunBeforeTheConcurrencyCheck(): array
    {
        return [
            'anonymous' => [
                'role' => 'anonymous',
                'withCsrf' => true,
                'target' => 'a',
                'status' => 401,
                'code' => 'unauthenticated',
            ],
            'missing csrf token' => [
                'role' => 'administrator',
                'withCsrf' => false,
                'target' => 'a',
                'status' => 403,
                'code' => 'invalid_csrf_token',
            ],
            'unknown record' => [
                'role' => 'administrator',
                'withCsrf' => true,
                'target' => 'missing',
                'status' => 404,
                'code' => 'not_found',
            ],
            'user who may not edit' => [
                'role' => 'viewer',
                'withCsrf' => true,
                'target' => 'a',
                'status' => 403,
                'code' => 'forbidden',
            ],
        ];
    }

    #[DataProvider('provideAccessChecksRunBeforeTheConcurrencyCheck')]
    public function testAccessChecksRunBeforeTheConcurrencyCheck(
        string $role,
        bool $withCsrf,
        string $target,
        int $status,
        string $code
    ): void {
        $this->actAs('administrator');
        $stale = $this->currentToken();
        $this->changeOutsideTheApi();
        $this->actAs($role);
        $url = $this->recordUrl($target === 'a' ? $this->a : 999999);
        $staleResponse = $this->send('PATCH', $url, ['Title' => 'No'], ['If-Match' => $stale], $withCsrf);
        $this->assertSingleError($status, $code, $staleResponse);
        Config::modify()->set(ApiController::class, 'require_if_match', true);
        $missingResponse = $this->send('PATCH', $url, ['Title' => 'No'], [], $withCsrf);
        $this->assertSingleError($status, $code, $missingResponse);
        if ($role === 'viewer') {
            $this->assertNull($staleResponse->getHeader('ETag'));
            $this->assertNull($missingResponse->getHeader('ETag'));
        }
        $this->assertSame('Changed outside', $this->storedValue('Title', $this->a));
    }

    public function testSudoCheckRunsBeforeTheConcurrencyCheck(): void
    {
        Config::modify()->set(ConcurrencyRecord::class, 'require_sudo_mode', true);
        $this->actAs('administrator');
        $stale = $this->currentToken();
        $this->changeOutsideTheApi();
        $staleResponse = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'No'], ['If-Match' => $stale]);
        $this->assertSingleError(403, 'sudo_required', $staleResponse);
        $this->assertNull($staleResponse->getHeader('ETag'));
        Config::modify()->set(ApiController::class, 'require_if_match', true);
        $missingResponse = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'No']);
        $this->assertSingleError(403, 'sudo_required', $missingResponse);
        $this->assertNull($missingResponse->getHeader('ETag'));
        $this->assertSame('Changed outside', $this->storedValue('Title', $this->a));
    }

    public static function provideConcurrencyCheckRunsBeforeTheBody(): array
    {
        return [
            'stale token and wrong content type' => [
                'body' => ['Title' => 'No'],
                'headers' => ['Content-Type' => 'text/plain'],
                'requireIfMatch' => false,
                'status' => 412,
                'code' => 'edit_conflict',
            ],
            'stale token and json list' => [
                'body' => [1, 2],
                'headers' => [],
                'requireIfMatch' => false,
                'status' => 412,
                'code' => 'edit_conflict',
            ],
            'stale token and unknown key' => [
                'body' => ['Nope' => 'x'],
                'headers' => [],
                'requireIfMatch' => false,
                'status' => 412,
                'code' => 'edit_conflict',
            ],
            'no token and wrong content type' => [
                'body' => ['Title' => 'No'],
                'headers' => ['Content-Type' => 'text/plain'],
                'requireIfMatch' => true,
                'status' => 428,
                'code' => 'precondition_required',
            ],
            'no token and unknown key' => [
                'body' => ['Nope' => 'x'],
                'headers' => [],
                'requireIfMatch' => true,
                'status' => 428,
                'code' => 'precondition_required',
            ],
        ];
    }

    #[DataProvider('provideConcurrencyCheckRunsBeforeTheBody')]
    public function testConcurrencyCheckRunsBeforeTheBody(
        array $body,
        array $headers,
        bool $requireIfMatch,
        int $status,
        string $code
    ): void {
        $this->actAs('administrator');
        $stale = $this->currentToken();
        $this->changeOutsideTheApi();
        if ($requireIfMatch) {
            Config::modify()->set(ApiController::class, 'require_if_match', true);
        } else {
            $headers['If-Match'] = $stale;
        }
        $response = $this->send('PATCH', $this->recordUrl($this->a), $body, $headers);
        $this->assertSingleError($status, $code, $response);
        $this->assertSame('Changed outside', $this->storedValue('Title', $this->a));
    }

    public function testEachFormVariantHasItsOwnToken(): void
    {
        $this->actAs('administrator');
        $contentBefore = $this->currentToken();
        $settingsBefore = $this->currentToken('?variant=settings');
        $this->assertNotSame($contentBefore, $settingsBefore);
        $this->changeOutsideTheApi();
        $contentAfter = $this->currentToken();
        $settingsAfter = $this->currentToken('?variant=settings');
        $this->assertSame($settingsBefore, $settingsAfter);
        $this->assertNotSame($contentBefore, $contentAfter);
        $settingsUrl = $this->recordUrl($this->a, '?variant=settings');
        $saved = $this->send('PATCH', $settingsUrl, ['Summary' => 'Settings save'], ['If-Match' => $settingsBefore]);
        $this->assertStatus(200, $saved);
        $this->assertSame('Settings save', $this->storedValue('Summary', $this->a));
        $settingsNow = $this->currentToken('?variant=settings');
        $wrong = $this->send('PATCH', $settingsUrl, ['Summary' => 'Wrong token'], ['If-Match' => $contentAfter]);
        $this->assertSingleError(412, 'edit_conflict', $wrong);
        $this->assertSame($settingsNow, $wrong->getHeader('ETag'));
        $this->assertSame('Settings save', $this->storedValue('Summary', $this->a));
        $content = $this->send('PATCH', $this->recordUrl($this->a), ['Title' => 'Content save'], ['If-Match' => $contentBefore]);
        $this->assertSingleError(412, 'edit_conflict', $content);
        $this->assertSame($this->currentToken(), $content->getHeader('ETag'));
        $this->assertSame('Changed outside', $this->storedValue('Title', $this->a));
    }

    public function testCreateAndDeleteAreNotCheckedRoutes(): void
    {
        Config::modify()->set(ApiController::class, 'require_if_match', true);
        $this->actAs('administrator');
        $created = $this->send('POST', 'admin/api/concurrency-test/records', ['Title' => 'New']);
        $this->assertStatus(201, $created);
        $this->assertNotNull($created->getHeader('Location'));
        $this->assertStatus(204, $this->send('DELETE', $this->recordUrl($this->b)));
        $this->assertNull(ConcurrencyRecord::get()->byID($this->b->ID));
    }
}
