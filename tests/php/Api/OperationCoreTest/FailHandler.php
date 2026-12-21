<?php

namespace SilverStripe\Admin\Tests\Api\OperationCoreTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;
use Error;
use RuntimeException;

class FailHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        $record = $context->getRecord();
        $record->Title = 'Half done';
        $record->write();
        if (($data['kind'] ?? '') === 'error') {
            throw new Error('Secret detail 42');
        }
        throw new RuntimeException('Secret detail 42');
    }
}
