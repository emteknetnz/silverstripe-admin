<?php

namespace SilverStripe\Admin\Tests\Api\BatchActionTest;

use SilverStripe\Admin\Api\ApiContext;

class RemoveHandler
{
    public function handle(ApiContext $context, array $data): mixed
    {
        $context->getRecord()->delete();
        return null;
    }
}
