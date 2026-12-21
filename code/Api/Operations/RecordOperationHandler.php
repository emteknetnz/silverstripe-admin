<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;

/**
 * Runs a record operation: POST /<resource>/<id>:<name> with a JSON body.
 */
interface RecordOperationHandler
{
    /**
     * Runs inside one transaction, and a Throwable rolls it back.
     *
     * @param array<string, mixed> $data The JSON body
     * @return array<string, mixed> The whole 200 body: the record's representation, or what the operation answers
     * @throws ApiException For a refusal
     */
    public function handle(ApiContext $context, array $data): array;
}
