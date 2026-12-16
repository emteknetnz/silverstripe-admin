<?php

namespace SilverStripe\Admin\Tests\Api\ActionCoreTest;

use SilverStripe\Admin\Api\ApiContext;

class CopyHandler
{
    public function handle(ApiContext $context, array $data): mixed
    {
        return $context->getRecord()->duplicate();
    }
}
