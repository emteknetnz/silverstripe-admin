<?php

namespace SilverStripe\Admin\Tests\Api\OperationCoreTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;
use SilverStripe\Admin\Api\Records\RecordRepresenter;

class CopyHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        $copy = $context->getRecord()->duplicate();
        return RecordRepresenter::singleton()->representWritten(
            ApiContext::create($context->getMember(), $context->getEntry(), $copy, false)
        );
    }
}
