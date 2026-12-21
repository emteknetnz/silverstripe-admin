<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;

/**
 * Serves /<module>/<name> and every path below it. Registered in the resource_handlers config of ApiController.
 */
interface ResourceHandler
{
    /**
     * @param string $rest The path after <module>/<name>: '' for the resource, 'items/3', or ':export' for an operation
     * @throws ApiException For a refusal. Answer 404 for an unknown path or method.
     */
    public function handleApiRequest(HTTPRequest $request, string $rest, ApiController $controller): HTTPResponse;
}
