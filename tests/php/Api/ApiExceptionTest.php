<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Control\HTTPResponse_Exception;
use SilverStripe\Dev\SapphireTest;

class ApiExceptionTest extends SapphireTest
{
    public function testFromErrorsHoldsTheListInInputOrder(): void
    {
        $first = ['type' => 'error', 'code' => 'forbidden', 'value' => 'No/é', 'index' => 3];
        $second = ['type' => 'error', 'code' => 'not_found', 'value' => 'Gone', 'index' => 1, 'id' => 9];
        $exception = ApiException::fromErrors(403, [3 => $first, 1 => $second]);
        $this->assertInstanceOf(ApiException::class, $exception);
        $this->assertInstanceOf(HTTPResponse_Exception::class, $exception);
        $this->assertSame([$first, $second], $exception->getErrors());
        $this->assertSame(403, $exception->getResponse()->getStatusCode());
        $this->assertSame('application/json', $exception->getResponse()->getHeader('Content-Type'));
        $body = (string) $exception->getResponse()->getBody();
        $this->assertSame(['status' => 'error', 'errors' => [$first, $second]], json_decode($body, true));
        $this->assertStringContainsString('No/é', $body);
        $this->assertSame($body, $exception->getMessage());
    }

    public static function provideOneErrorConstructor(): array
    {
        return [
            'with a field' => [
                'status' => 422,
                'code' => 'validation_failed',
                'message' => 'Bad',
                'field' => 'Title',
                'expected' => [['type' => 'error', 'code' => 'validation_failed', 'value' => 'Bad', 'field' => 'Title']],
            ],
            'without a field' => [
                'status' => 404,
                'code' => 'not_found',
                'message' => 'Gone',
                'field' => null,
                'expected' => [['type' => 'error', 'code' => 'not_found', 'value' => 'Gone']],
            ],
        ];
    }

    #[DataProvider('provideOneErrorConstructor')]
    public function testOneErrorConstructor(int $status, string $code, string $message, ?string $field, array $expected): void
    {
        $exception = new ApiException($status, $code, $message, $field);
        $this->assertSame($status, $exception->getResponse()->getStatusCode());
        $this->assertSame($expected, $exception->getErrors());
        $this->assertSame('application/json', $exception->getResponse()->getHeader('Content-Type'));
        $body = json_decode((string) $exception->getResponse()->getBody(), true);
        $this->assertSame(['status' => 'error', 'errors' => $expected], $body);
    }
}
