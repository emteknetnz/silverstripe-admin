<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\ORM\DataObject;
use SilverStripe\Versioned\Versioned;

/**
 * Lists the versions of a record, newest first.
 */
class VersionHistory implements SubResourceListHandler
{
    public function appliesTo(DataObject $record): bool
    {
        return $record->hasExtension(Versioned::class);
    }

    /**
     * @return array{items: array, total: int, limit: int, offset: int}
     */
    public function listSubResource(HTTPRequest $request, ApiContext $context, RequestHandler $controller): array
    {
        $record = $context->getRecord();
        // Old drafts show content that a reader never saw
        if (!$context->canEdit()) {
            throw new ApiException(403, 'forbidden', 'You cannot read the versions of this record.');
        }
        [$limit, $offset] = RecordLister::singleton()->readPaging($request);
        $list = Versioned::get_all_versions($record::class, $record->ID)->sort('Version', 'DESC');
        $items = [];
        foreach ($list->limit($limit, $offset) as $version) {
            $items[] = [
                'version' => (int) $version->Version,
                'title' => $version->Title,
                'lastEdited' => $version->LastEdited,
                'author' => $version->Author()?->Title,
                'published' => (bool) $version->WasPublished,
                'isCurrent' => (string) $version->Version === (string) $record->Version,
            ];
        }
        return ['items' => $items, 'total' => $list->count(), 'limit' => $limit, 'offset' => $offset];
    }
}
