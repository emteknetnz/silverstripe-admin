<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Security\Member;

/**
 * Runs a collection action: POST /<resource>:<action> with a JSON body and no ids. Registered as the handler of an
 * ActionRegistry entry that sets collection: true.
 */
interface CollectionActionHandler
{
    /**
     * Runs inside one transaction. A Throwable rolls it back.
     *
     * @param array $action The registry entry, plus the keys module and resource (the address it was called on) and request
     * @param array $data The JSON body
     * @throws ApiException For a refusal
     */
    public function handle(array $action, array $data, Member $member): HTTPResponse;
}
