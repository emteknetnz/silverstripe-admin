<?php

namespace SilverStripe\Admin\Tests\Api\OperationCoreTest;

use SilverStripe\Admin\Api\ApiContext;

class UntypedHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        return [];
    }
}
