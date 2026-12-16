<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Tests\Api\ApiRoutingTest\ApiRoutingTestController;
use SilverStripe\Admin\Tests\Api\ApiRoutingTest\ApiRoutingTestExtension;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Security\SecurityToken;

class ApiRoutingTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $required_extensions = [
        ApiController::class => [ApiRoutingTestExtension::class],
    ];

    protected static $extra_controllers = [
        ApiRoutingTestController::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Injector::inst()->load([ApiController::class => ['class' => ApiRoutingTestController::class]]);
        ApiRoutingTestExtension::$depth = 0;
    }

    public static function provideNoUserAnswersUnauthenticated(): array
    {
        return [
            'api root' => [
                'method' => 'GET',
                'url' => 'admin/api',
                'headers' => [],
            ],
            'unknown route' => [
                'method' => 'GET',
                'url' => 'admin/api/nope/nope',
                'headers' => [],
            ],
            'throwing route' => [
                'method' => 'GET',
                'url' => 'admin/api/jig-throw',
                'headers' => [],
            ],
            'post without token' => [
                'method' => 'POST',
                'url' => 'admin/api/nope/nope',
                'headers' => [],
            ],
            'patch with token' => [
                'method' => 'PATCH',
                'url' => 'admin/api/nope/nope',
                'headers' => ['X-SecurityID' => 'jig-token'],
            ],
        ];
    }

    #[DataProvider('provideNoUserAnswersUnauthenticated')]
    public function testNoUserAnswersUnauthenticated(string $method, string $url, array $headers): void
    {
        $this->actAs('anonymous');
        $response = $this->apiRequest($method, $url, 'error', [], $headers);
        $this->assertStatus(401, $response);
        $this->assertErrorEnvelope('unauthenticated', $response);
        $this->assertNull($response->getHeader('Location'));
    }

    public function testUserWithoutCmsPermissionGetsNotFound(): void
    {
        $this->actAs('no-permissions');
        $response = $this->apiRequest('GET', 'admin/api/nope/nope', 'error');
        $this->assertStatus(404, $response);
        $this->assertErrorEnvelope('not_found', $response);
    }

    public static function provideUnknownRoutesAnswerNotFound(): array
    {
        return [
            'two unknown segments' => ['url' => 'admin/api/nope/nope'],
            'one unknown segment' => ['url' => 'admin/api/nope'],
            'five unknown segments' => ['url' => 'admin/api/nope/nope/nope/nope/nope'],
            'extra segment after throwing route' => ['url' => 'admin/api/jig-throw/extra'],
            'extra segment after wrapped route' => ['url' => 'admin/api/jig-wrapped/extra'],
        ];
    }

    #[DataProvider('provideUnknownRoutesAnswerNotFound')]
    public function testUnknownRoutesAnswerNotFound(string $url): void
    {
        $this->actAs('administrator');
        $response = $this->apiRequest('GET', $url, 'error');
        $this->assertStatus(404, $response);
        $this->assertErrorEnvelope('not_found', $response);
        $this->assertStringNotContainsString('jig-secret-detail', (string) $response->getBody());
    }

    public static function provideWriteWithBadTokenAnswersForbidden(): array
    {
        return [
            'post without token' => ['method' => 'POST', 'headers' => []],
            'patch without token' => ['method' => 'PATCH', 'headers' => []],
            'put without token' => ['method' => 'PUT', 'headers' => []],
            'delete without token' => ['method' => 'DELETE', 'headers' => []],
            'post with wrong token' => ['method' => 'POST', 'headers' => ['X-SecurityID' => 'wrong-token']],
            'patch with wrong token' => ['method' => 'PATCH', 'headers' => ['X-SecurityID' => 'wrong-token']],
        ];
    }

    #[DataProvider('provideWriteWithBadTokenAnswersForbidden')]
    public function testWriteWithBadTokenAnswersForbidden(string $method, array $headers): void
    {
        $this->actAs('administrator');
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $response = $this->apiRequest($method, 'admin/api/nope/nope', 'error', [], $headers);
        $this->assertStatus(403, $response);
        $this->assertErrorEnvelope('invalid_csrf_token', $response);
    }

    public static function provideRightTokenReachesRouting(): array
    {
        return [
            'post' => ['method' => 'POST', 'headers' => ['X-SecurityID' => 'jig-token']],
            'patch' => ['method' => 'PATCH', 'headers' => ['X-SecurityID' => 'jig-token']],
            'delete' => ['method' => 'DELETE', 'headers' => ['X-SecurityID' => 'jig-token']],
            'get and head without token' => ['method' => 'GET', 'headers' => []],
        ];
    }

    #[DataProvider('provideRightTokenReachesRouting')]
    public function testRightTokenReachesRouting(string $method, array $headers): void
    {
        $this->actAs('administrator');
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $response = $this->apiRequest($method, 'admin/api/nope/nope', 'error', [], $headers);
        $this->assertStatus(404, $response);
        $this->assertErrorEnvelope('not_found', $response);
        if ($method === 'GET') {
            $head = $this->mainSession->sendRequest('HEAD', 'admin/api/nope/nope', [], ['Accept' => 'application/json']);
            $this->assertStatus(404, $head);
        }
    }

    public function testUncaughtThrowableAnswersServerError(): void
    {
        $this->actAs('administrator');
        $this->expectProbeLog('error', '/jig-secret-detail/');
        $response = $this->apiRequest('GET', 'admin/api/jig-throw', 'error');
        $this->assertStatus(500, $response);
        $this->assertErrorEnvelope('server_error', $response);
        $body = (string) $response->getBody();
        foreach (['jig-secret-detail', 'jig-secret.php', 'RuntimeException', 'ApiRoutingTest'] as $leak) {
            $this->assertStringNotContainsString($leak, $body);
        }
    }

    public static function provideParseJsonBody(): array
    {
        return [
            'not json content type' => [
                'contentType' => 'text/plain',
                'body' => ['Title' => 'x'],
                'status' => 415,
                'code' => 'unsupported_media_type',
                'parsed' => null,
            ],
            'json string' => [
                'contentType' => 'application/json',
                'body' => 'not an object',
                'status' => 400,
                'code' => 'invalid_json',
                'parsed' => null,
            ],
            'json list' => [
                'contentType' => 'application/json',
                'body' => [1, 2],
                'status' => 400,
                'code' => 'invalid_json',
                'parsed' => null,
            ],
            'json object' => [
                'contentType' => 'application/json',
                'body' => ['Title' => 'x'],
                'status' => 204,
                'code' => null,
                'parsed' => '{"Title":"x"}',
            ],
            'json object with charset' => [
                'contentType' => 'application/json; charset=utf-8',
                'body' => ['Title' => 'x'],
                'status' => 204,
                'code' => null,
                'parsed' => '{"Title":"x"}',
            ],
        ];
    }

    #[DataProvider('provideParseJsonBody')]
    public function testParseJsonBody(
        string $contentType,
        array|string $body,
        int $status,
        ?string $code,
        ?string $parsed
    ): void {
        $this->actAs('administrator');
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $headers = ['Content-Type' => $contentType, 'X-SecurityID' => 'jig-token'];
        $response = $this->apiRequest('POST', 'admin/api/jig-body', 'error', $body, $headers);
        $this->assertStatus($status, $response);
        if ($code !== null) {
            $this->assertErrorEnvelope($code, $response);
            return;
        }
        $this->assertSame($parsed, $response->getHeader('X-Jig-Body'));
    }

    public function testExtensionWrapsRequestHandling(): void
    {
        $this->actAs('administrator');
        $response = $this->apiRequest('GET', 'admin/api/jig-wrapped', 'error');
        $this->assertStatus(204, $response);
        $this->assertSame('1', $response->getHeader('X-Jig-Depth'));
        $this->assertSame('admin/api/jig-wrapped', $response->getHeader('X-Jig-Wrapped'));
        $this->assertSame(0, ApiRoutingTestExtension::$depth);
    }

    public static function provideShellStillServesOtherUrls(): array
    {
        return [
            'pages' => ['url' => 'admin/pages'],
            'sibling starting with api' => ['url' => 'admin/apix'],
            'settings' => ['url' => 'admin/settings'],
        ];
    }

    #[DataProvider('provideShellStillServesOtherUrls')]
    public function testShellStillServesOtherUrls(string $url): void
    {
        $this->actAs('administrator');
        $response = $this->get($url);
        $this->assertStatus(200, $response);
        $this->assertStringContainsString('id="ss-boot"', (string) $response->getBody());
    }

    private function assertErrorEnvelope(string $code, HTTPResponse $response): void
    {
        $decoded = json_decode((string) $response->getBody(), true);
        $this->assertIsArray($decoded);
        $this->assertSame(['errors', 'status'], $this->sortedKeys($decoded));
        $this->assertSame('error', $decoded['status']);
        $this->assertCount(1, $decoded['errors']);
        $error = $decoded['errors'][0];
        $this->assertSame('error', $error['type']);
        $this->assertSame($code, $error['code']);
        $this->assertIsString($error['value']);
        $this->assertNotSame('', $error['value']);
        $this->assertArrayNotHasKey('field', $error);
        $this->assertStringStartsWith('application/json', (string) $response->getHeader('Content-Type'));
    }

    private function sortedKeys(array $data): array
    {
        $keys = array_keys($data);
        sort($keys);
        return $keys;
    }
}
