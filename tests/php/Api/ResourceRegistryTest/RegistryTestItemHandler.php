<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\SubResourceItemHandler;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RegistryTestItemHandler implements SubResourceItemHandler, TestOnly
{
    public function appliesTo(DataObject $record): bool
    {
        return true;
    }

    public function readSubResource(HTTPRequest $request, ApiContext $context, string $item, RequestHandler $controller): array
    {
        return [];
    }
}
