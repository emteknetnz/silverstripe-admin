<?php

namespace SilverStripe\Admin\Tests\Api\BatchOperationTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;
use SilverStripe\Admin\Api\Records\RecordRepresenter;

class RetitleHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        $record = $context->getRecord();
        $record->Title = $data['Title'] ?? 'Retitled';
        $record->write();
        return RecordRepresenter::singleton()->representWritten($context);
    }
}
