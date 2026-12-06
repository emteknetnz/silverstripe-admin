<?php

namespace SilverStripe\Admin\Tests\Api\ModuleRoutesTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\SubResourceListHandler;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class OtherNotesListHandler implements SubResourceListHandler, TestOnly
{
    public static array $calls = [];

    public function appliesTo(DataObject $record): bool
    {
        return $record->Title !== 'Without Notes';
    }

    public function listSubResource(HTTPRequest $request, ApiContext $context, RequestHandler $controller): array
    {
        OtherNotesListHandler::$calls[] = $context->getRecord()->ID;
        return ['handler' => 'other-list', 'recordID' => $context->getRecord()->ID];
    }
}
