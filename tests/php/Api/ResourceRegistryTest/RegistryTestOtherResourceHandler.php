<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\ResourceHandler;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;

class RegistryTestOtherResourceHandler implements ResourceHandler, TestOnly
{
    public function handleApiRequest(HTTPRequest $request, string $rest, ApiController $controller): HTTPResponse
    {
        return HTTPResponse::create('', 204);
    }
}
