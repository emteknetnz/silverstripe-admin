<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use Throwable;

/**
 * POST /<resource>:<action> with {"ids": [...]}: a record action on each record, each in its own transaction.
 */
class ActionBatch
{
    use Injectable;

    public const MAX_IDS = 100;

    /**
     * @param array<string, mixed> $body The decoded body
     * @return array{int[], array<string, mixed>} The IDs, and the rest of the body, which is the body of each record's action
     * @throws ApiException 422 when ids is not 1 to 100 different positive whole numbers
     */
    public function parseBody(array $body): array
    {
        $ids = $body['ids'] ?? null;
        unset($body['ids']);
        $errors = BatchErrors::singleton();
        $isValid = is_array($ids) && array_is_list($ids) && $ids && count($ids) <= ActionBatch::MAX_IDS;
        foreach ($isValid ? $ids : [] as $id) {
            $isValid = $isValid && $errors->isID($id);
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
     * Runs the action on each record. Every record that exists is checked for sudo mode before any record runs.
     *
     * @param int[] $ids From parseBody()
     * @param array<string, mixed> $data From parseBody()
     * @param callable(DataObject): void $assertSudoMode
     * @return array{items: array[], removed: int[], errors: array[]} Every ID is in exactly one list, each in request order
     * @throws ApiException 403 when a record needs sudo mode and it is inactive
     */
    public function run(ServedClass $entry, string $name, array $ids, array $data, Member $member, callable $assertSudoMode): array
    {
        $resolver = RecordResolver::singleton();
        $found = [];
        $errors = [];
        foreach ($ids as $id) {
            try {
                $found[$id] = $resolver->findRecord($entry, $member, (string) $id);
                Probe::addToSummary('class', $found[$id]::class);
                $assertSudoMode($found[$id]);
            } catch (ApiException $e) {
                if ($e->getErrors()[0]['code'] === 'sudo_required') {
                    throw $e;
                }
                $errors[$id] = BatchErrors::singleton()->createItem($e, null, $id);
            }
        }
        $items = [];
        $removed = [];
        foreach ($found as $id => $record) {
            try {
                $isRemoved = $this->runOne($entry, $name, $record, $data, $member);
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
                $errors[$id] = BatchErrors::singleton()->createItem($e, null, $id);
            }
        }
        return [
            'items' => array_values($items),
            'removed' => array_values($removed),
            'errors' => array_values(array_filter(array_map(fn (int $id) => $errors[$id] ?? null, $ids))),
        ];
    }

    /**
     * @param array<string, mixed> $data
     * @return bool Whether the action removed the record
     * @throws Throwable
     */
    private function runOne(ServedClass $entry, string $name, DataObject $record, array $data, Member $member): bool
    {
        $registry = ActionRegistry::singleton();
        $definition = $registry->findRecordAction($name, $record::class);
        if (!$definition) {
            throw new ApiException(
                422,
                'action_not_available',
                _t(__CLASS__ . '.ACTION_NOT_AVAILABLE', 'The action does not apply to this record.')
            );
        }
        $context = ApiContext::create($member, $entry, $record, false);
        $runner = ActionRunner::singleton();
        $runner->assertRecordAllowed($definition, $context);
        $runner->runRecordAction($definition, $context, $data);
        return !DataObject::get_by_id($record->ClassName, $record->ID);
    }
}
