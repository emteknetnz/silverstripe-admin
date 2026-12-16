<?php

namespace SilverStripe\Admin\Tests\Api\BatchActionTest;

use SilverStripe\Admin\Api\ApiContext;

class RetitleHandler
{
    public function handle(ApiContext $context, array $data): mixed
    {
        $record = $context->getRecord();
        $record->Title = $data['Title'] ?? 'Retitled';
        $record->write();
        return null;
    }
}
