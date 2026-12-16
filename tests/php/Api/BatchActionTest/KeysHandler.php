<?php

namespace SilverStripe\Admin\Tests\Api\BatchActionTest;

use SilverStripe\Admin\Api\ApiContext;

class KeysHandler
{
    public function handle(ApiContext $context, array $data): mixed
    {
        $keys = array_keys($data);
        sort($keys);
        $record = $context->getRecord();
        $record->Title = implode(',', $keys);
        $record->write();
        return null;
    }
}
