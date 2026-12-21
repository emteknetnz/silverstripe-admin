<?php

namespace SilverStripe\Admin\Tests\Api\OperationCoreTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;
use SilverStripe\Core\Validation\ValidationException;

class InvalidHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        $record = $context->getRecord();
        $record->Title = 'Half done';
        $record->write();
        throw new ValidationException('The title is taken.');
    }
}
