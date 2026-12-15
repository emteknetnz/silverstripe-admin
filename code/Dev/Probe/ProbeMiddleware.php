<?php

namespace SilverStripe\Admin\Dev\Probe;

use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Control\Middleware\HTTPMiddleware;
use SilverStripe\Security\Permission;
use Throwable;

/**
 * Dev-only: gives each request an ID, sets it as X-Request-Id and writes the request summary line to the probe log.
 */
class ProbeMiddleware implements HTTPMiddleware
{
    public function process(HTTPRequest $request, callable $delegate)
    {
        if (!Director::isDev()) {
            return $delegate($request);
        }
        $requestId = Probe::beginRequest($request);
        Permission::observeChecks(
            fn ($code, $result) => Probe::addToSummary(
                'permissions',
                (is_array($code) ? implode('|', $code) : $code) . '=' . ($result ? 'yes' : 'no')
            )
        );
        $status = 500;
        try {
            $response = $delegate($request);
            if ($response instanceof HTTPResponse) {
                $status = $response->getStatusCode();
                Probe::recordResponse($request, $response);
                $response->addHeader('X-Request-Id', $requestId);
            }
            return $response;
        } catch (Throwable $exception) {
            Probe::exception($exception);
            throw $exception;
        } finally {
            Permission::observeChecks(null);
            Probe::endRequest($status);
        }
    }
}
