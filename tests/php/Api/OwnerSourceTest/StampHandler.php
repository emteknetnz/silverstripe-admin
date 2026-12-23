<?php

namespace SilverStripe\Admin\Tests\Api\OwnerSourceTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;
use SilverStripe\Admin\Api\Records\RecordRepresenter;

class StampHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        $record = $context->getRecord();
        $record->Title = 'Stamped';
        $record->write();
        return RecordRepresenter::singleton()->representWritten($context);
    }
}
