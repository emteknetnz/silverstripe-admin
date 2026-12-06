<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Control\HTTPResponse_Exception;

/**
 * Throws the API error envelope from any depth. RequestHandler::handleRequest() and
 * ApiController::handleRequest() turn it into the response.
 */
class ApiException extends HTTPResponse_Exception
{
    public function __construct(int $status, string $code, string $message, ?string $field = null)
    {
        $error = ['type' => 'error', 'code' => $code, 'value' => $message];
        if ($field !== null) {
            $error['field'] = $field;
        }
        $body = json_encode(['status' => 'error', 'errors' => [$error]], JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        $response = HTTPResponse::create($body, $status);
        $response->addHeader('Content-Type', 'application/json');
        parent::__construct($response);
    }
}
