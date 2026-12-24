<?php

namespace SilverStripe\Admin\Tests\Contract\ShellFixturesTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Operations\RecordOperationHandler;
use SilverStripe\Admin\Api\Records\RecordRepresenter;

class FieldsTouchHandler implements RecordOperationHandler
{
    public function handle(ApiContext $context, array $data): array
    {
        return RecordRepresenter::singleton()->representWritten($context);
    }
}
