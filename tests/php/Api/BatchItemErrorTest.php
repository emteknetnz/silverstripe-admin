<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Operations\BatchItemError;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use TypeError;

class BatchItemErrorTest extends ApiTestCase
{
    public static function provideItemFromApiException(): array
    {
        return [
            'first error of a list' => [
                'status' => 422,
                'errors' => [
                    ['type' => 'error', 'code' => 'validation_failed', 'value' => 'Bad', 'field' => 'Title'],
                    ['type' => 'error', 'code' => 'required', 'value' => 'Second'],
                ],
                'index' => 2,
                'id' => 7,
                'expected' => ['type' => 'error', 'code' => 'validation_failed', 'value' => 'Bad', 'index' => 2, 'id' => 7, 'field' => 'Title'],
            ],
            'no index' => [
                'status' => 403,
                'errors' => [['type' => 'error', 'code' => 'forbidden', 'value' => 'No']],
                'index' => null,
                'id' => 5,
                'expected' => ['type' => 'error', 'code' => 'forbidden', 'value' => 'No', 'id' => 5],
            ],
            'index zero and no id' => [
                'status' => 404,
                'errors' => [['type' => 'error', 'code' => 'not_found', 'value' => 'Gone']],
                'index' => 0,
                'id' => null,
                'expected' => ['type' => 'error', 'code' => 'not_found', 'value' => 'Gone', 'index' => 0],
            ],
        ];
    }

    #[DataProvider('provideItemFromApiException')]
    public function testItemFromApiException(int $status, array $errors, ?int $index, ?int $id, array $expected): void
    {
        $exception = ApiException::fromErrors($status, $errors);
        $this->assertSame($expected, BatchItemError::fromThrowable($exception, $index, $id));
    }

    public static function provideItemFromOtherThrowable(): array
    {
        return [
            'runtime exception' => [
                'exception' => RuntimeException::class,
                'index' => 1,
                'id' => 4,
                'expected' => ['type' => 'error', 'code' => 'operation_failed', 'value' => 'The action failed.', 'index' => 1, 'id' => 4],
            ],
            'type error' => [
                'exception' => TypeError::class,
                'index' => null,
                'id' => null,
                'expected' => ['type' => 'error', 'code' => 'operation_failed', 'value' => 'The action failed.'],
            ],
        ];
    }

    #[DataProvider('provideItemFromOtherThrowable')]
    public function testItemFromOtherThrowable(string $exception, ?int $index, ?int $id, array $expected): void
    {
        $this->expectProbeLog('error', '/Secret detail 7/');
        $this->assertSame($expected, BatchItemError::fromThrowable(new $exception('Secret detail 7'), $index, $id));
    }
}
