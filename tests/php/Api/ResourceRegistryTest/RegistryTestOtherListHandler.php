<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\SubResourceListHandler;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RegistryTestOtherListHandler implements SubResourceListHandler, TestOnly
{
    public function appliesTo(DataObject $record): bool
    {
        return true;
    }

    public function listSubResource(HTTPRequest $request, ApiContext $context, RequestHandler $controller): array
    {
        return [];
    }
}
