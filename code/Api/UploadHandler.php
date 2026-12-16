<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * Takes the upload of a resource: a POST to the resource or to a record's children with a body that is not JSON.
 * Registered as the uploader of a served-class entry.
 */
interface UploadHandler
{
    /**
     * Stores the file of the request as a new record, and answers the context to read it back with. The caller has
     * checked the login and the CSRF token, and that the user may view the collection or the parent.
     *
     * @param DataObject|null $parent The record the URL names, null at the root
     * @throws ApiException 403 when the member may not create there, 422 with the field "file" when the upload is refused
     */
    public function upload(HTTPRequest $request, ServedClass $entry, Member $member, ?DataObject $parent): ApiContext;
}
