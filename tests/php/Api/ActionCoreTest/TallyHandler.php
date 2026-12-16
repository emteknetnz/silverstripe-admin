<?php

namespace SilverStripe\Admin\Tests\Api\ActionCoreTest;

use SilverStripe\Admin\Api\CollectionActionHandler;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Security\Member;

class TallyHandler implements CollectionActionHandler
{
    public function handle(array $action, array $data, Member $member): HTTPResponse
    {
        ActionOther::create(['Title' => $action['name'] . ':' . $member->Email . ':' . ($data['note'] ?? '')])->write();
        $response = HTTPResponse::create('{"active":true}', 200);
        $response->addHeader('Content-Type', 'application/json');
        $response->addHeader('X-Tally', 'done');
        return $response;
    }
}
