<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Control\HTTPResponse_Exception;
use SilverStripe\Core\Validation\ValidationResult;

/**
 * The error envelope, thrown from any depth. ApiController::handleRequest() turns it into the response. It holds one
 * error, or the errors of a batch that reports every failed item, which fromErrors() builds.
 */
class ApiException extends HTTPResponse_Exception
{
    /**
     * @var array[] Each with type, code and value, and optionally field, index and id
     */
    private array $errors;

    public function __construct(int $status, string $code, string $message, ?string $field = null)
    {
        $error = ['type' => 'error', 'code' => $code, 'value' => $message];
        if ($field !== null) {
            $error['field'] = $field;
        }
        $this->errors = [$error];
        parent::__construct(ApiException::createResponse($status, $this->errors));
    }

    /**
     * @param array[] $errors Each with type, code and value, and optionally field, index and id
     */
    public static function fromErrors(int $status, array $errors): ApiException
    {
        $errors = array_values($errors);
        $exception = new ApiException($status, '', '');
        $exception->errors = $errors;
        $response = ApiException::createResponse($status, $errors);
        $exception->setResponse($response);
        $exception->message = (string) $response->getBody();
        return $exception;
    }

    /**
     * The 422 of a refused write, with one error for each message of a ValidationResult, in its order.
     *
     * @param array<int|string, array{message: string, messageCast?: string, fieldName?: string|null}> $messages At least one
     * @param array<string, string> $map API key by form field name
     */
    public static function fromMessages(array $messages, array $map = []): ApiException
    {
        $errors = [];
        foreach ($messages as $message) {
            $text = (string) $message['message'];
            if (($message['messageCast'] ?? '') === ValidationResult::CAST_HTML) {
                $text = html_entity_decode(strip_tags($text), ENT_QUOTES);
            }
            $error = ['type' => 'error', 'code' => 'validation_failed', 'value' => $text];
            $field = $message['fieldName'] ?? null;
            if ($field) {
                $error['field'] = $map[$field] ?? $field;
            }
            $errors[] = $error;
        }
        return ApiException::fromErrors(422, $errors);
    }

    /**
     * @return array[]
     */
    public function getErrors(): array
    {
        return $this->errors;
    }

    /**
     * @param array[] $errors
     */
    private static function createResponse(int $status, array $errors): HTTPResponse
    {
        $body = json_encode(
            ['status' => 'error', 'errors' => $errors],
            JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE
        );
        $response = HTTPResponse::create($body, $status);
        $response->addHeader('Content-Type', 'application/json');
        return $response;
    }
}
