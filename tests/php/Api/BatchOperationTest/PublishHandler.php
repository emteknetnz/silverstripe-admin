<?php

namespace SilverStripe\Admin\Tests\Api\BatchOperationTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;
use SilverStripe\Admin\Api\Records\RecordRepresenter;

class PublishHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        $context->getRecord()->publishSingle();
        return RecordRepresenter::singleton()->representWritten($context);
    }
}
