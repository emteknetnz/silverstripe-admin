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
     * Admin has already checked the login and, for a non-GET, the CSRF token.
     *
     * @param string $rest The path after <module>/<name> with no leading slash, '' for the resource itself,
     *                     and ':<action>' with its colon for <module>/<name>:<action>
     * @throws ApiException For a refusal. Answer 404 for an unknown path or method.
     */
    public function handleApiRequest(HTTPRequest $request, string $rest, ApiController $controller): HTTPResponse;
}
