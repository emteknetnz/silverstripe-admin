<?php

namespace SilverStripe\Admin\Tests\Api\ModuleRoutesTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\SubResourceListHandler;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class NotesListHandler implements SubResourceListHandler, TestOnly
{
    public static array $calls = [];

    public function appliesTo(DataObject $record): bool
    {
        return $record->Title !== 'Without Notes';
    }

    public function listSubResource(HTTPRequest $request, ApiContext $context, RequestHandler $controller): array
    {
        NotesListHandler::$calls[] = $context->getRecord()->ID;
        return ['handler' => 'list', 'recordID' => $context->getRecord()->ID];
    }
}
