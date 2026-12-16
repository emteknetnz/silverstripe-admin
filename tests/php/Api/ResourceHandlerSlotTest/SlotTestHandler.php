<?php

namespace SilverStripe\Admin\Tests\Api\ResourceHandlerSlotTest;

use RuntimeException;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\ResourceHandler;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;

class SlotTestHandler implements ResourceHandler, TestOnly
{
    public static int $calls = 0;

    public function handleApiRequest(HTTPRequest $request, string $rest, ApiController $controller): HTTPResponse
    {
        SlotTestHandler::$calls++;
        $method = $request->httpMethod();
        if ($rest === 'boom') {
            throw new RuntimeException('jig-slot-secret /var/www/jig-slot-secret.php');
        }
        if (($method === 'GET' && in_array($rest, ['', 'one', 'one/two'], true)) || ($method === 'POST' && $rest === ':start')) {
            return HTTPResponse::create(json_encode(['items' => [$method, $rest]]), 200)
                ->addHeader('Content-Type', 'application/json');
        }
        throw new ApiException(404, 'not_found', 'Unknown.');
    }
}
