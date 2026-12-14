<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use RuntimeException;
use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Dev\TestOnly;

class ProbeMiddlewareTestController extends Controller implements TestOnly
{
    private static array $allowed_actions = ['item', 'missing', 'fail', 'invalid', 'notAnError'];

    public function item(HTTPRequest $request): HTTPResponse
    {
        return HTTPResponse::create('ok', 200);
    }

    public function missing(): void
    {
        $this->httpError(404);
    }

    public function invalid(): HTTPResponse
    {
        return $this->errorEnvelope(400);
    }

    public function notAnError(): HTTPResponse
    {
        return $this->errorEnvelope(200);
    }

    private function errorEnvelope(int $status): HTTPResponse
    {
        $body = json_encode([
            'status' => 'error',
            'errors' => [
                ['type' => 'error', 'code' => 'first-code', 'value' => 'First'],
                ['type' => 'error', 'code' => 'second-code', 'field' => 'Title'],
            ],
        ]);
        return HTTPResponse::create($body, $status)->addHeader('Content-Type', 'application/json');
    }

    public function fail(): void
    {
        throw new RuntimeException('probe middleware test failure');
    }
}
