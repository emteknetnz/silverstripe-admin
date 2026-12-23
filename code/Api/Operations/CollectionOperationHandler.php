<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Security\Member;

/**
 * Runs a collection operation: POST /<resource>:<operation> with a JSON body and no ids.
 */
interface CollectionOperationHandler
{
    /**
     * Runs inside one transaction, and a Throwable rolls it back.
     *
     * @param ServedClass $entry The served-class entry of the resource the request addressed
     * @param array<string, mixed> $data The JSON body
     * @return array<string, mixed> The whole 200 body
     * @throws ApiException For a refusal
     */
    public function handle(ServedClass $entry, OperationDefinition $definition, array $data, Member $member): array;
}
