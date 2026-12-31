<?php

namespace SilverStripe\Admin\Tests\Api\RelationsTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\SubResourceUploadHandler;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RelationUploadHandler implements SubResourceUploadHandler, TestOnly
{
    public function appliesTo(DataObject $record): bool
    {
        return $record->Title !== 'Refused';
    }

    public function uploadSubResource(HTTPRequest $request, ApiContext $context): array
    {
        return ['id' => (int) $context->getRecord()->ID];
    }
}
