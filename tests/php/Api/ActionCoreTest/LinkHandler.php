<?php

namespace SilverStripe\Admin\Tests\Api\ActionCoreTest;

use SilverStripe\Admin\Api\ApiContext;

class LinkHandler
{
    public function handle(ApiContext $context, array $data): mixed
    {
        return ['active' => true];
    }
}
