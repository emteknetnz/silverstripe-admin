<?php

namespace SilverStripe\Admin\Tests\Api\ActionCoreTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Core\Validation\ValidationException;

class InvalidHandler
{
    public function handle(ApiContext $context, array $data): mixed
    {
        $record = $context->getRecord();
        $record->Title = 'Half done';
        $record->write();
        throw new ValidationException('The title is taken.');
    }
}
