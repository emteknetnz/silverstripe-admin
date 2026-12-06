<?php

namespace SilverStripe\Admin\Tests\Api\ModuleRoutesTest;

use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\ResourceHandler;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;

class OtherThingsHandler implements ResourceHandler, TestOnly
{
    public static array $calls = [];

    public function handleApiRequest(HTTPRequest $request, string $rest, ApiController $controller): HTTPResponse
    {
        OtherThingsHandler::$calls[] = [$request->httpMethod(), $rest];
        if ($rest === 'conflict') {
            throw new ApiException(409, 'test_conflict', 'Conflict from test.');
        }
        $response = HTTPResponse::create(json_encode(['rest' => $rest, 'method' => $request->httpMethod()]), 200);
        $response->addHeader('Content-Type', 'application/json');
        return $response;
    }
}
