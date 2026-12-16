<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Control\HTTPResponse_Exception;

/**
 * The error envelope, thrown from any depth. It holds several errors for a batch that reports every failed item.
 */
class ApiErrors extends HTTPResponse_Exception
{
    /**
     * @param array[] $errors Each with type, code and value, and optionally field, index and id
     */
    public function __construct(int $status, private array $errors)
    {
        $body = json_encode(
            ['status' => 'error', 'errors' => array_values($errors)],
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE
        );
        $response = HTTPResponse::create($body, $status);
        $response->addHeader('Content-Type', 'application/json');
        parent::__construct($response);
    }

    /**
     * @return array[]
     */
    public function getErrors(): array
    {
        return array_values($this->errors);
    }
}
