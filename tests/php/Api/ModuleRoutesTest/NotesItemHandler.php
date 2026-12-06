<?php

namespace SilverStripe\Admin\Tests\Api\ModuleRoutesTest;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\SubResourceItemHandler;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class NotesItemHandler implements SubResourceItemHandler, TestOnly
{
    public static array $calls = [];

    public function appliesTo(DataObject $record): bool
    {
        return $record->Title !== 'Without Notes';
    }

    public function readSubResource(HTTPRequest $request, ApiContext $context, string $item, RequestHandler $controller): array
    {
        NotesItemHandler::$calls[] = $item;
        return ['handler' => 'item', 'recordID' => $context->getRecord()->ID, 'item' => $item];
    }
}
