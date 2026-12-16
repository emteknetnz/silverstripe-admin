<?php

namespace SilverStripe\Admin\Tests\Api\BatchActionTest;

use SilverStripe\Admin\Api\ApiContext;
use Error;
use RuntimeException;

class FailHandler
{
    public function handle(ApiContext $context, array $data): mixed
    {
        $record = $context->getRecord();
        $title = $record->Title;
        $record->Title = 'Half done';
        $record->write();
        if ($title !== 'Second') {
            return null;
        }
        if (($data['kind'] ?? '') === 'error') {
            throw new Error('Secret detail 42');
        }
        throw new RuntimeException('Secret detail 42');
    }
}
