<?php

namespace SilverStripe\Admin\Tests\Api\BatchOperationTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use Error;
use RuntimeException;

class FailHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        $record = $context->getRecord();
        $title = $record->Title;
        $record->Title = 'Half done';
        $record->write();
        if ($title !== 'Second') {
            return RecordRepresenter::singleton()->representWritten($context);
        }
        if (($data['kind'] ?? '') === 'error') {
            throw new Error('Secret detail 42');
        }
        throw new RuntimeException('Secret detail 42');
    }
}
