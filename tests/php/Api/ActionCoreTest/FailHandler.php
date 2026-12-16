<?php

namespace SilverStripe\Admin\Tests\Api\ActionCoreTest;

use SilverStripe\Admin\Api\ApiContext;
use Error;
use RuntimeException;

class FailHandler
{
    public function handle(ApiContext $context, array $data): mixed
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
