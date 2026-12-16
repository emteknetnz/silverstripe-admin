<?php

namespace SilverStripe\Admin\Tests\Api\BatchActionTest;

use SilverStripe\Admin\Api\ApiContext;

class PublishHandler
{
    public function handle(ApiContext $context, array $data): mixed
    {
        $context->getRecord()->publishSingle();
        return null;
    }
}
