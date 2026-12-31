<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\ORM\DataObject;

/**
 * Answers POST /<module>/<resource>/<id>/<name>. Registered in the sub_resources config of ApiController.
 */
interface SubResourceUploadHandler
{
    public function appliesTo(DataObject $record): bool;

    /**
     * Called only for a record that the user can edit, with sudo mode active when the class needs it.
     *
     * @return array<string, mixed> The whole body of the 200 answer
     */
    public function uploadSubResource(HTTPRequest $request, ApiContext $context): array;
}
