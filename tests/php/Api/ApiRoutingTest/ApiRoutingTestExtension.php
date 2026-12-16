<?php

namespace SilverStripe\Admin\Tests\Api\ApiRoutingTest;

use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;

/**
 * @extends Extension<ApiController>
 */
class ApiRoutingTestExtension extends Extension implements TestOnly
{
    public static int $depth = 0;

    protected function updateRequestHandling(HTTPRequest $request, callable &$handle): void
    {
        $inner = $handle;
        $handle = static function () use ($request, $inner) {
            ApiRoutingTestExtension::$depth++;
            try {
                $response = $inner();
            } finally {
                ApiRoutingTestExtension::$depth--;
            }
            $response->addHeader('X-Jig-Wrapped', $request->getURL());
            return $response;
        };
    }
}
