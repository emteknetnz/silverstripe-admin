<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Operations\BatchItemError;
use SilverStripe\Admin\Api\Relations\RelationBatch;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Security\Member;
use Throwable;

/**
 * PATCH /<resource> with {"items": [...]}: a partial PATCH of each item's record, each in its own transaction.
 */
class ListBatch
{
    use Injectable;

    /**
     * @param array<string, mixed> $body The decoded body
     * @return array<int, array<string, mixed>> The items, each with an ID
     * @throws ApiException 422 for a key other than items, or an items value that is not 1 to 100 objects with a
     * different positive whole number as ID each
     */
    public function parseItems(array $body): array
    {
        $items = RelationBatch::singleton()->parseItems($body);
        foreach ($items as $item) {
            if (!array_key_exists('ID', $item) || !RecordResolver::isID($item['ID'])) {
                throw new ApiException(
                    422,
                    'validation_failed',
                    _t(__CLASS__ . '.ID_REQUIRED', 'Each item in "items" needs an "ID" that is a positive whole number.'),
                    'items'
                );
            }
        }
        return $items;
    }

    /**
     * @param array<int, array<string, mixed>> $items From parseItems()
     * @return array{items: array[], errors: array[]} The full representation of each written record and the error of
     * each failed item, each in request order
     */
    public function run(ApiController $controller, ServedClass $entry, array $items, Member $member): array
    {
        $written = [];
        $errors = [];
        foreach ($items as $index => $item) {
            $id = (int) $item['ID'];
            try {
                $written[] = $this->writeItem($controller, $entry, $item, $member);
            } catch (Throwable $e) {
                $errors[] = BatchItemError::fromThrowable($e, $index, $id);
            }
        }
        return ['items' => $written, 'errors' => $errors];
    }

    /**
     * The checks of a single PATCH, in its order: the record, the right to edit it, the token, then the keys.
     *
     * @param array<string, mixed> $item
     * @return array<string, mixed>
     * @throws Throwable
     */
    private function writeItem(ApiController $controller, ServedClass $entry, array $item, Member $member): array
    {
        $record = RecordResolver::singleton()->findRecord($entry, $member, (string) $item['ID']);
        Probe::addToSummary('class', $record::class);
        $context = ApiContext::create($member, $entry, $record, false);
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        if (!Sabotage::isOn('list-batch-skips-edit-check') && !$context->canEdit()) {
            throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_EDIT', 'You cannot edit this record.'));
        }
        if (array_key_exists('ifMatch', $item)) {
            if (!is_string($item['ifMatch'])) {
                throw new ApiException(
                    422,
                    'validation_failed',
                    _t(__CLASS__ . '.IF_MATCH_INVALID', 'The "ifMatch" key takes the token of the record as a string.'),
                    'ifMatch'
                );
            }
            $controller->checkToken(trim($item['ifMatch']), $context);
        }
        unset($item['ID'], $item['ifMatch']);
        $controller->patchRecord($context, $item);
        return RecordRepresenter::singleton()->representWritten($context);
    }
}
