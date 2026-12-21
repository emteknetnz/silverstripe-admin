<?php

namespace SilverStripe\Admin\Tests\Api\BatchOperationTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Core\Validation\ValidationException;

class CheckHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        $record = $context->getRecord();
        $title = $record->Title;
        $record->Title = 'Half done';
        $record->write();
        if ($title === 'Second') {
            throw new ValidationException('The title is taken.');
        }
        return RecordRepresenter::singleton()->representWritten($context);
    }
}
