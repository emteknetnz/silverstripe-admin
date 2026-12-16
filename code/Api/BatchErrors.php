<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use Psr\Log\LoggerInterface;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use Throwable;

/**
 * Turns what one record or item of a batch threw into its error item.
 */
class BatchErrors
{
    use Injectable;

    /**
     * An ApiErrors keeps its first error. Any other Throwable, a PHP Error included, is logged and becomes
     * action_failed with a generic message, so no detail reaches the client.
     *
     * @param int|null $index The position of the item in the request, for a list batch
     * @param int|null $id The ID of the record, when the request names a valid one
     * @return array{type: string, code: string, value: string, index?: int, id?: int, field?: string}
     */
    public function createItem(Throwable $exception, ?int $index, ?int $id): array
    {
        if ($exception instanceof ApiErrors) {
            $error = $exception->getErrors()[0];
        } else {
            Injector::inst()->get(LoggerInterface::class)->error($exception->getMessage(), ['exception' => $exception]);
            $error = [
                'type' => 'error',
                'code' => 'action_failed',
                'value' => _t(__CLASS__ . '.ACTION_FAILED', 'The action failed.'),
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

    /**
     * @return bool Whether the value is a positive whole number, as an int or a string of digits
     */
    public function isID(mixed $id): bool
    {
        return (is_int($id) && $id >= 1) || (is_string($id) && preg_match('/^[1-9][0-9]*$/', $id) === 1);
    }
}
