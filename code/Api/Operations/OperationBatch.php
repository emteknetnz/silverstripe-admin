<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Admin\Api\Records\RecordResolver;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use Throwable;

/**
 * POST /<resource>:<operation> with {"ids": [...]}: a record operation on each record, each in its own transaction.
 */
class OperationBatch
{
    use Injectable;

    public const MAX_IDS = 100;

    /**
     * @param array<string, mixed> $body The decoded body
     * @return array{int[], array<string, mixed>} The IDs, and the rest of the body, which is the body of each record's operation
     * @throws ApiException 422 when ids is not 1 to 100 different positive whole numbers
     */
    public function parseBody(array $body): array
    {
        $ids = $body['ids'] ?? null;
        unset($body['ids']);
        $isValid = is_array($ids) && array_is_list($ids) && $ids && count($ids) <= OperationBatch::MAX_IDS;
        foreach ($isValid ? $ids : [] as $id) {
            $isValid = $isValid && RecordResolver::isID($id);
        }
        $isValid = $isValid && count(array_unique(array_map('strval', $ids))) === count($ids);
        if (!$isValid) {
            throw new ApiException(
                422,
                'validation_failed',
                _t(__CLASS__ . '.IDS_INVALID', 'The "ids" key takes 1 to 100 different positive whole numbers.'),
                'ids'
            );
        }
        return [array_map('intval', $ids), $body];
    }

    /**
     * Runs the operation on each record. Every record that exists is checked for sudo mode before any record runs.
     *
     * @param int[] $ids From parseBody()
     * @param array<string, mixed> $data From parseBody()
     * @param callable(DataObject): void $checkSudoMode
     * @return array{items: array[], removed: int[], errors: array[]} Every ID is in exactly one list, each in request order
     * @throws ApiException 403 when a record needs sudo mode and it is inactive
     */
    public function run(ServedClass $entry, string $name, array $ids, array $data, Member $member, callable $checkSudoMode): array
    {
        $resolver = RecordResolver::singleton();
        $found = [];
        $errors = [];
        foreach ($ids as $id) {
            try {
                $found[$id] = $resolver->findRecord($entry, $member, (string) $id);
                Probe::addToSummary('class', $found[$id]::class);
                $checkSudoMode($found[$id]);
            } catch (ApiException $e) {
                if ($e->getErrors()[0]['code'] === 'sudo_required') {
                    throw $e;
                }
                $errors[$id] = BatchItemError::fromThrowable($e, null, $id);
            }
        }
        // Every record is checked before any record runs, as a change to one can turn the check of another
        $checked = [];
        foreach ($found as $id => $record) {
            try {
                $checked[$id] = $this->checkRecord($entry, $name, $record, $member);
            } catch (Throwable $e) {
                $errors[$id] = BatchItemError::fromThrowable($e, null, $id);
            }
        }
        // Read before any record runs, to tell what this batch did from what was already so
        $wasDone = array_map(fn (DataObject $record) => $this->isDone($name, $record), array_intersect_key($found, $checked));
        $items = [];
        $removed = [];
        foreach ($checked as $id => [$definition, $context]) {
            $record = $found[$id];
            try {
                $isRemoved = $this->runOne($definition, $context, $name, $data, $wasDone[$id]);
                if ($isRemoved) {
                    $removed[$id] = $id;
                } else {
                    $items[$id] = RecordRepresenter::singleton()->representListItem(
                        $entry,
                        DataObject::get_by_id($record->ClassName, $record->ID),
                        $member,
                        false
                    );
                }
            } catch (Throwable $e) {
                $errors[$id] = BatchItemError::fromThrowable($e, null, $id);
            }
        }
        return [
            'items' => array_values($items),
            'removed' => array_values($removed),
            'errors' => array_values(array_filter(array_map(fn (int $id) => $errors[$id] ?? null, $ids))),
        ];
    }

    /**
     * @return array{OperationDefinition, ApiContext}
     * @throws ApiException 422 when the operation does not apply to the record, 403 when the member may not run it
     */
    private function checkRecord(ServedClass $entry, string $name, DataObject $record, Member $member): array
    {
        $definition = OperationRegistry::singleton()->findRecordOperation($name, $record::class);
        if (!$definition) {
            throw new ApiException(
                422,
                'operation_not_available',
                _t(__CLASS__ . '.OPERATION_NOT_AVAILABLE', 'The action does not apply to this record.')
            );
        }
        $context = ApiContext::create($member, $entry, $record, false);
        OperationRunner::singleton()->checkRecordAllowed($definition, $context);
        return [$definition, $context];
    }

    /**
     * @param array<string, mixed> $data
     * @param bool $wasDone Whether the record was in the end state of the operation before the batch started
     * @return bool Whether the operation removed the record
     * @throws Throwable
     */
    private function runOne(OperationDefinition $definition, ApiContext $context, string $name, array $data, bool $wasDone): bool
    {
        $record = $context->getRecord();
        if ($wasDone || !$this->isDone($name, $record)) {
            OperationRunner::singleton()->runRecordOperation($definition, $context, $data);
        }
        return !DataObject::get_by_id($record->ClassName, $record->ID);
    }

    /**
     * False for a handler that cannot tell, so it always runs.
     */
    private function isDone(string $name, DataObject $record): bool
    {
        $handler = OperationRegistry::singleton()->findRecordOperation($name, $record::class)?->getHandler();
        return $handler
            && is_a($handler, RecordOperationEndState::class, true)
            && Injector::inst()->get($handler)->isDone($record);
    }
}
