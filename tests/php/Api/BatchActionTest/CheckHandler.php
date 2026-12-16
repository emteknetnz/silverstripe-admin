<?php

namespace SilverStripe\Admin\Tests\Api\BatchActionTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Core\Validation\ValidationException;

class CheckHandler
{
    public function handle(ApiContext $context, array $data): mixed
    {
        $record = $context->getRecord();
        $title = $record->Title;
        $record->Title = 'Half done';
        $record->write();
        if ($title === 'Second') {
            throw new ValidationException('The title is taken.');
        }
        return null;
    }
}
