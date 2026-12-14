<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use Psr\Log\LoggerInterface;
use RuntimeException;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Dev\TestOnly;

class AssertStatusTestController extends Controller implements TestOnly
{
    private static array $allowed_actions = ['ok', 'long', 'boom', 'warn'];

    public function ok(): HTTPResponse
    {
        return HTTPResponse::create('assert status ok body', 200);
    }

    public function long(): HTTPResponse
    {
        return HTTPResponse::create(str_repeat('a', 2000) . str_repeat('b', 500), 200);
    }

    public function boom(): HTTPResponse
    {
        try {
            throw new RuntimeException('assert status test failure');
        } catch (RuntimeException $exception) {
            Probe::exception($exception);
            return HTTPResponse::create('assert status server error', 500);
        }
    }

    public function warn(): HTTPResponse
    {
        Injector::inst()->get(LoggerInterface::class)->warning('assert status test warning');
        return HTTPResponse::create('assert status bad request', 400);
    }
}
