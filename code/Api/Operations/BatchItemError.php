<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use Psr\Log\LoggerInterface;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Core\Injector\Injector;
use Throwable;

/**
 * Turns what one record or item of a batch threw into its error item.
 */
class BatchItemError
{
    /**
     * An ApiException keeps its first error. Any other Throwable, a PHP Error included, is logged and becomes
     * operation_failed with a generic message, so no detail reaches the client.
     *
     * @param int|null $index The position of the item in the request, for a list batch
     * @param int|null $id The ID of the record, when the request names a valid one
     * @return array{type: string, code: string, value: string, index?: int, id?: int, field?: string}
     */
    public static function fromThrowable(Throwable $exception, ?int $index, ?int $id): array
    {
        if ($exception instanceof ApiException) {
            $error = $exception->getErrors()[0];
        } else {
            Injector::inst()->get(LoggerInterface::class)->error($exception->getMessage(), ['exception' => $exception]);
            $error = [
                'type' => 'error',
                'code' => 'operation_failed',
                'value' => _t(__CLASS__ . '.OPERATION_FAILED', 'The action failed.'),
            ];
        }
        $item = ['type' => $error['type'], 'code' => $error['code'], 'value' => $error['value']];
        if ($index !== null) {
            $item['index'] = $index;
        }
        if ($id !== null) {
            $item['id'] = $id;
        }
        if (isset($error['field'])) {
            $item['field'] = $error['field'];
        }
        return $item;
    }
}
