<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\ORM\DataObject;

/**
 * Answers GET /<module>/<resource>/<id>/<name>/<item>. Registered in the sub_resources config of ApiController.
 */
interface SubResourceItemHandler
{
    public function appliesTo(DataObject $record): bool;

    public function readSubResource(HTTPRequest $request, ApiContext $context, string $item, RequestHandler $controller): array;
}
