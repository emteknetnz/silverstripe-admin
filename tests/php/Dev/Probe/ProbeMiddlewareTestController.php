<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use RuntimeException;
use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;

class ProbeMiddlewareTestController extends Controller implements TestOnly
{
    private static array $allowed_actions = ['item', 'missing', 'fail'];

    public function item(HTTPRequest $request): HTTPResponse
    {
        return HTTPResponse::create('ok', 200);
    }

    public function missing(): void
    {
        $this->httpError(404);
    }

    public function fail(): void
    {
        throw new RuntimeException('probe middleware test failure');
    }
}
