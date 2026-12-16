<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

/**
 * The error envelope with one error. ApiController::handleRequest() turns it into the response.
 */
class ApiException extends ApiErrors
{
    public function __construct(int $status, string $code, string $message, ?string $field = null)
    {
        $error = ['type' => 'error', 'code' => $code, 'value' => $message];
        if ($field !== null) {
            $error['field'] = $field;
        }
        parent::__construct($status, [$error]);
    }
}
