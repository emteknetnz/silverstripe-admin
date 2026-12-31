<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\SubResourceUploadHandler;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RegistryTestUploadHandler implements SubResourceUploadHandler, TestOnly
{
    public function appliesTo(DataObject $record): bool
    {
        return true;
    }

    public function uploadSubResource(HTTPRequest $request, ApiContext $context): array
    {
        return [];
    }
}
