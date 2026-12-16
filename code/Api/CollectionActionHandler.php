<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Security\Member;

/**
 * Runs a collection action: POST /<resource>:<action> with a JSON body and no ids.
 */
interface CollectionActionHandler
{
    /**
     * Runs inside one transaction, and a Throwable rolls it back.
     *
     * @param array<string, mixed> $action The registry entry
     * @param array<string, mixed> $data The JSON body
     * @throws ApiException For a refusal
     */
    public function handle(array $action, array $data, Member $member): HTTPResponse;
}
