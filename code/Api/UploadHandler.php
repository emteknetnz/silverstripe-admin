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
     * Stores the file of the request as a new record, and answers the context to read it back with.
     *
     * @param DataObject|null $parent The record the URL names, null at the root
     * @throws ApiException 403 when the member may not create there, 422 with the field "file" when the upload is refused
     */
    public function upload(HTTPRequest $request, ServedClass $entry, Member $member, ?DataObject $parent): ApiContext;

    /**
     * The address that an upload field over this resource posts to.
     *
     * @param string $listLink The address of the resource's list
     * @param array<string, string|int> $context The context of the field, as a list picker of its form has it
     */
    public function getFieldUploadLink(string $listLink, array $context): string;

    /**
     * The class name of the dialog that chooses an existing record for an upload field, null when the member may not.
     */
    public function getChooserClass(Member $member): ?string;
}
