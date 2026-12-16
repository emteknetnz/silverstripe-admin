<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\ORM\DataObject;

/**
 * Answers GET /<module>/<resource>/<id>/<name>. Registered in the sub_resources config of ApiController.
 */
interface SubResourceListHandler
{
    public function appliesTo(DataObject $record): bool;

    public function listSubResource(HTTPRequest $request, ApiContext $context, RequestHandler $controller): array;
}
