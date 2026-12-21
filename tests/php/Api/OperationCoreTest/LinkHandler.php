<?php

namespace SilverStripe\Admin\Tests\Api\OperationCoreTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;

class LinkHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        return ['active' => true];
    }
}
