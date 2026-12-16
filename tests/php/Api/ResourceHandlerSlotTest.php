<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Tests\Api\ResourceHandlerSlotTest\SlotTestHandler;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\SecurityToken;

class ResourceHandlerSlotTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(ApiController::class, 'resource_handlers', [
            ['module' => 'admin', 'name' => 'jig-widgets', 'handler' => SlotTestHandler::class],
        ]);
        SlotTestHandler::$calls = 0;
    }

    private function request(string $method, string $url, string $schema, array $headers = []): HTTPResponse
    {
        if ($method !== 'GET') {
            $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        }
        $body = $method === 'POST' ? [] : null;
        return $this->apiRequest($method, $url, $schema, $body, $headers);
    }

    public static function provideHandlerAnswersItsAddress(): array
    {
        return [
            'resource itself' => [
                'method' => 'GET',
                'url' => 'admin/api/admin/jig-widgets',
                'rest' => '',
            ],
            'one segment below' => [
                'method' => 'GET',
                'url' => 'admin/api/admin/jig-widgets/one',
                'rest' => 'one',
            ],
            'two segments below' => [
                'method' => 'GET',
                'url' => 'admin/api/admin/jig-widgets/one/two',
                'rest' => 'one/two',
            ],
            'query string is not part of the rest' => [
                'method' => 'GET',
                'url' => 'admin/api/admin/jig-widgets/one?x=1',
                'rest' => 'one',
            ],
            'action' => [
                'method' => 'POST',
                'url' => 'admin/api/admin/jig-widgets:start',
                'rest' => ':start',
            ],
        ];
    }

    #[DataProvider('provideHandlerAnswersItsAddress')]
    public function testHandlerAnswersItsAddress(string $method, string $url, string $rest): void
    {
        $this->actAs('administrator');
        $response = $this->request($method, $url, 'plain-list', ['X-SecurityID' => 'jig-token']);
        $this->assertStatus(200, $response);
        $this->assertSame(['items' => [$method, $rest]], json_decode((string) $response->getBody(), true));
        $this->assertSame(1, SlotTestHandler::$calls);
    }

    public static function provideHandlerAnswersNotFoundItself(): array
    {
        return [
            'unknown path' => [
                'method' => 'GET',
                'url' => 'admin/api/admin/jig-widgets/nope',
            ],
            'unknown method' => [
                'method' => 'DELETE',
                'url' => 'admin/api/admin/jig-widgets/one',
            ],
            'unknown action' => [
                'method' => 'POST',
                'url' => 'admin/api/admin/jig-widgets:nope',
            ],
        ];
    }

    #[DataProvider('provideHandlerAnswersNotFoundItself')]
    public function testHandlerAnswersNotFoundItself(string $method, string $url): void
    {
        $this->actAs('administrator');
        $response = $this->request($method, $url, 'error', ['X-SecurityID' => 'jig-token']);
        $this->assertStatus(404, $response);
        $this->assertErrorEnvelope('not_found', $response);
        $this->assertSame(1, SlotTestHandler::$calls);
    }

    public static function provideUnregisteredAddressAnswersNotFound(): array
    {
        return [
            'other name' => ['url' => 'admin/api/admin/jig-other'],
            'other segment' => ['url' => 'admin/api/jig-seg/jig-widgets'],
            'name with a suffix' => ['url' => 'admin/api/admin/jig-widgetsx'],
        ];
    }

    #[DataProvider('provideUnregisteredAddressAnswersNotFound')]
    public function testUnregisteredAddressAnswersNotFound(string $url): void
    {
        $this->actAs('administrator');
        $response = $this->request('GET', $url, 'error');
        $this->assertStatus(404, $response);
        $this->assertErrorEnvelope('not_found', $response);
        $this->assertSame(0, SlotTestHandler::$calls);
    }

    public static function provideCsrfCheckRunsBeforeTheHandler(): array
    {
        return [
            'post without token' => [
                'method' => 'POST',
                'url' => 'admin/api/admin/jig-widgets:start',
                'headers' => [],
            ],
            'post with wrong token' => [
                'method' => 'POST',
                'url' => 'admin/api/admin/jig-widgets:start',
                'headers' => ['X-SecurityID' => 'wrong-token'],
            ],
            'delete without token' => [
                'method' => 'DELETE',
                'url' => 'admin/api/admin/jig-widgets/one',
                'headers' => [],
            ],
        ];
    }

    #[DataProvider('provideCsrfCheckRunsBeforeTheHandler')]
    public function testCsrfCheckRunsBeforeTheHandler(string $method, string $url, array $headers): void
    {
        $this->actAs('administrator');
        $response = $this->request($method, $url, 'error', $headers);
        $this->assertStatus(403, $response);
        $this->assertErrorEnvelope('invalid_csrf_token', $response);
        $this->assertSame(0, SlotTestHandler::$calls);
    }

    public function testLoginCheckRunsBeforeTheHandler(): void
    {
        $this->actAs('anonymous');
        $response = $this->request('GET', 'admin/api/admin/jig-widgets/one', 'error');
        $this->assertStatus(401, $response);
        $this->assertErrorEnvelope('unauthenticated', $response);
        $this->assertSame(0, SlotTestHandler::$calls);
    }

    public function testThrowFromHandlerAnswersServerError(): void
    {
        $this->actAs('administrator');
        $this->expectProbeLog('error', '/jig-slot-secret/');
        $response = $this->request('GET', 'admin/api/admin/jig-widgets/boom', 'error');
        $this->assertStatus(500, $response);
        $this->assertErrorEnvelope('server_error', $response);
        $body = (string) $response->getBody();
        foreach (['jig-slot-secret', 'jig-slot-secret.php', 'RuntimeException', 'SlotTestHandler'] as $leak) {
            $this->assertStringNotContainsString($leak, $body);
        }
        $this->assertSame(1, SlotTestHandler::$calls);
    }

    private function assertErrorEnvelope(string $code, HTTPResponse $response): void
    {
        $decoded = json_decode((string) $response->getBody(), true);
        $this->assertIsArray($decoded);
        $this->assertSame('error', $decoded['status']);
        $this->assertCount(1, $decoded['errors']);
        $this->assertSame($code, $decoded['errors'][0]['code']);
    }
}
