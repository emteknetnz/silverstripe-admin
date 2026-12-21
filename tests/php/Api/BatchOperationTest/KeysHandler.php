<?php

namespace SilverStripe\Admin\Tests\Api\BatchOperationTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;
use SilverStripe\Admin\Api\Records\RecordRepresenter;

class KeysHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        $keys = array_keys($data);
        sort($keys);
        $record = $context->getRecord();
        $record->Title = implode(',', $keys);
        $record->write();
        return RecordRepresenter::singleton()->representWritten($context);
    }
}
