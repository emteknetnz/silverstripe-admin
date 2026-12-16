<?php

namespace SilverStripe\Admin\Tests\Api\ApiRoutingTest;

use RuntimeException;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;

class ApiRoutingTestController extends ApiController implements TestOnly
{
    private static array $url_handlers = [
        'GET jig-throw' => 'jigThrow',
        'POST jig-body' => 'jigBody',
        'GET jig-wrapped' => 'jigWrapped',
    ];

    private static array $allowed_actions = [
        'jigThrow',
        'jigBody',
        'jigWrapped',
    ];

    public function jigThrow(HTTPRequest $request): HTTPResponse
    {
        throw new RuntimeException('jig-secret-detail /var/www/jig-secret.php');
    }

    public function jigBody(HTTPRequest $request): HTTPResponse
    {
        $parsed = $this->parseJsonBody($request);
        return HTTPResponse::create('', 204)->addHeader('X-Jig-Body', json_encode($parsed));
    }

    public function jigWrapped(HTTPRequest $request): HTTPResponse
    {
        return HTTPResponse::create('', 204)->addHeader('X-Jig-Depth', (string) ApiRoutingTestExtension::$depth);
    }
}
