<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Relations;

use LogicException;
use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\Api\Records\PositionWriter;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Admin\Api\Records\RecordResolver;
use SilverStripe\Admin\Api\Records\RecordWriter;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\ORM\ManyManyThroughList;
use SilverStripe\ORM\RelationList;
use SilverStripe\Security\Member;

/**
 * PATCH /<resource>/<id>/<relation> with {"items": [...]}: several children of a relation in one transaction.
 */
class RelationBatch
{
    use Injectable;

    public const MAX_ITEMS = 100;

    /**
     * @param array<string, mixed> $body The decoded body
     * @return array<int, array<string, mixed>> The items
     * @throws ApiException 422 for a key other than items, or an items value that is not 1 to 100 objects with no ID twice
     */
    public function parseItems(array $body): array
    {
        foreach (array_keys($body) as $key) {
            if ($key !== 'items') {
                throw $this->createItemsError('field_not_writable', _t(__CLASS__ . '.KEY_NOT_WRITABLE', 'The "{key}" key cannot be written.', ['key' => (string) $key]), (string) $key);
            }
        }
        $items = $body['items'] ?? null;
        $isValid = is_array($items) && array_is_list($items) && $items && count($items) <= RelationBatch::MAX_ITEMS;
        foreach ($isValid ? $items : [] as $item) {
            $isValid = $isValid && is_array($item) && ($item === [] || !array_is_list($item));
        }
        if (!$isValid) {
            throw $this->createItemsError('validation_failed', _t(__CLASS__ . '.ITEMS_INVALID', 'The "items" key takes 1 to 100 objects.'), 'items');
        }
        $seen = [];
        foreach ($items as $item) {
            if (array_key_exists('ID', $item) && RecordResolver::isID($item['ID'])) {
                $id = (string) $item['ID'];
                if (isset($seen[$id])) {
                    throw $this->createItemsError('validation_failed', _t(__CLASS__ . '.ID_TWICE', 'An ID can appear once only.'), 'items');
                }
                $seen[$id] = true;
            }
        }
        return $items;
    }

    /**
     * Writes the rows of a has_many. Every item is checked before any row is written.
     *
     * @param array<int, array<string, mixed>> $items From parseItems()
     * @param callable(DataObject): void $checkSudoMode
     * @return array<int, array<string, mixed>> The full representation of each row, in request order
     * @throws ApiException 403, 404 or 422 with an error for each failed item
     */
    public function writeRows(
        RequestHandler $requestHandler,
        ApiContext $parent,
        string $name,
        ServedClass $childEntry,
        string $childClass,
        array $items,
        callable $checkSudoMode
    ): array {
        $member = $parent->getMember();
        $relationWriter = RelationWriter::singleton();
        $recordWriter = RecordWriter::create();
        $list = $relationWriter->createList($parent->getRecord(), 'has_many', $name);
        $sortField = $childEntry->getExplicitSort() ?? '';
        $errors = [];
        $rows = [];
        $positions = [];
        foreach ($items as $index => $item) {
            $id = null;
            try {
                $relationWriter->checkNoForeignKey($parent->getRecord(), $name, $item);
                if (array_key_exists('ID', $item)) {
                    $id = $this->readID($item['ID']);
                    $record = $this->findRow($list, $childEntry, $childClass, $member, (string) $id);
                    if (!$record) {
                        throw $this->createNotFound();
                    }
                    if (!ApiContext::create($member, $childEntry, $record, false)->canEdit()) {
                        throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_EDIT', 'You cannot edit this record.'));
                    }
                    unset($item['ID']);
                } else {
                    $class = is_string($item['ClassName'] ?? null) ? $item['ClassName'] : null;
                    $record = $relationWriter->createChild($parent, $name, $childEntry, $class);
                    unset($item['ClassName']);
                }
                $checkSudoMode($record);
                if ($sortField !== '' && array_key_exists($sortField, $item)) {
                    $positions[$index] = PositionWriter::singleton()->parsePosition($item[$sortField], $sortField);
                    unset($item[$sortField]);
                }
                $context = ApiContext::create($member, $childEntry, $record, false);
                $form = ServedFormFactory::singleton()->createForm($context, $requestHandler);
                $rows[$index] = [$context, $form, $recordWriter->prepare($context, $form, $item)];
            } catch (ApiException $e) {
                if ($e->getErrors()[0]['code'] === 'sudo_required') {
                    throw $e;
                }
                $errors[$index] = $this->createItemError($e, $index, $id);
                unset($positions[$index]);
            }
        }
        foreach ($this->findSharedPositions($positions) as $index) {
            if (!isset($errors[$index])) {
                $errors[$index] = $this->createItemError($this->createSharedPosition($sortField), $index, $this->readIDOrNull($items[$index]));
            }
        }
        $this->checkNoErrors($errors);
        $ids = $recordWriter->inTransaction(function () use ($rows, $recordWriter, &$errors, $positions, $list, $childClass, $sortField) {
            $ids = [];
            foreach ($rows as $index => [$context, $form, $prepared]) {
                try {
                    $recordWriter->save($context, $form, $prepared);
                } catch (ApiException $e) {
                    $errors[$index] = $this->createItemError($e, $index, $context->getRecord()->exists() ? (int) $context->getRecord()->ID : null);
                }
                $ids[$index] = (string) $context->getRecord()->ID;
            }
            $this->checkNoErrors($errors);
            if ($positions) {
                $byID = [];
                foreach ($positions as $index => $position) {
                    $byID[$ids[$index]] = $position;
                }
                $order = PositionWriter::singleton()->arrange(
                    array_map('strval', $list->sort([$sortField => 'ASC', 'ID' => 'ASC'])->column('ID')),
                    $byID
                );
                PositionWriter::singleton()->writeRecordOrder($childClass, $sortField, $order);
            }
            return $ids;
        });
        $answer = [];
        foreach ($rows as $index => [$context]) {
            $record = $context->getRecord();
            $reloaded = ApiContext::create($member, $childEntry, DataObject::get_by_id($record->ClassName, (int) $ids[$index]), false);
            $answer[] = RecordRepresenter::singleton()->represent($reloaded);
        }
        return $answer;
    }

    /**
     * Writes the join fields of the linked children of a many_many. Every item is tried before the rollback, so the
     * error list holds the access errors and the join validation errors together.
     *
     * @param array<int, array<string, mixed>> $items From parseItems()
     * @return array<int, array<string, mixed>> The list item of each child with its join fields, in request order
     * @throws ApiException 403, 404 or 422 with an error for each failed item
     */
    public function writeJoins(ApiContext $parent, string $kind, string $name, ServedClass $childEntry, array $items): array
    {
        $member = $parent->getMember();
        $writer = RelationWriter::singleton();
        $list = $writer->createList($parent->getRecord(), $kind, $name);
        if (!$list instanceof ManyManyList && !$list instanceof ManyManyThroughList) {
            throw new LogicException("The relation $name is not a many_many");
        }
        $fields = $writer->findJoinFields($list);
        $sortField = $parent->getEntry()->getRelationSort($name);
        $errors = [];
        $rows = [];
        $positions = [];
        foreach ($items as $index => $item) {
            $id = null;
            try {
                if (!array_key_exists('ID', $item) || !RecordResolver::isID($item['ID'])) {
                    throw new ApiException(
                        422,
                        'validation_failed',
                        _t(__CLASS__ . '.ID_REQUIRED', 'The "ID" field takes the ID of a linked record.'),
                        'ID'
                    );
                }
                $id = $this->readID($item['ID']);
                $child = $this->findRow($list, $childEntry, $list->dataClass(), $member, (string) $id);
                if (!$child) {
                    throw $this->createNotFound();
                }
                unset($item['ID']);
                if ($sortField !== '' && array_key_exists($sortField, $item)) {
                    $positions[$index] = PositionWriter::singleton()->parsePosition($item[$sortField], $sortField);
                    unset($item[$sortField]);
                }
                $rows[$index] = [$child, $writer->parseJoin($item, $fields)];
            } catch (ApiException $e) {
                $errors[$index] = $this->createItemError($e, $index, $id);
                unset($positions[$index]);
            }
        }
        foreach ($this->findSharedPositions($positions) as $index) {
            if (!isset($errors[$index])) {
                $errors[$index] = $this->createItemError($this->createSharedPosition($sortField), $index, $this->readIDOrNull($items[$index]));
                unset($rows[$index]);
            }
        }
        RecordWriter::create()->inTransaction(function () use ($rows, $writer, $list, &$errors, $positions, $parent, $name, $sortField) {
            foreach ($rows as $index => [$child, $values]) {
                try {
                    RecordWriter::create()->inTransaction(fn () => $writer->updateJoin($list, $child, $values));
                } catch (ApiException $e) {
                    $errors[$index] = $this->createItemError($e, $index, (int) $child->ID);
                }
            }
            $this->checkNoErrors($errors);
            if ($positions) {
                $byID = [];
                foreach ($positions as $index => $position) {
                    $byID[(string) $rows[$index][0]->ID] = $position;
                }
                PositionWriter::singleton()->moveLinked($parent->getRecord(), $name, $list, $sortField, $byID);
            }
        });
        $answer = [];
        foreach ($rows as [$child]) {
            $answer[] = $writer->representLinked($parent, $kind, $name, $childEntry, (string) $child->ID);
        }
        return $answer;
    }

    /**
     * @throws ApiException 403 when any item is forbidden, else 404 when any is not found, else 422
     */
    private function checkNoErrors(array $errors): void
    {
        if (!$errors) {
            return;
        }
        ksort($errors);
        $codes = array_column($errors, 'code');
        $status = in_array('forbidden', $codes, true) ? 403 : (in_array('not_found', $codes, true) ? 404 : 422);
        throw ApiException::fromErrors($status, $errors);
    }

    /**
     * @return array<string, mixed> The error, with index and id before field
     */
    private function createItemError(ApiException $exception, int $index, ?int $id): array
    {
        $error = $exception->getErrors()[0];
        $item = ['type' => $error['type'], 'code' => $error['code'], 'value' => $error['value'], 'index' => $index];
        if ($id !== null) {
            $item['id'] = $id;
        }
        if (isset($error['field'])) {
            $item['field'] = $error['field'];
        }
        return $item;
    }

    private function createSharedPosition(string $sortField): ApiException
    {
        return new ApiException(
            422,
            'validation_failed',
            _t(__CLASS__ . '.POSITION_SHARED', 'Two items cannot have the same position.'),
            $sortField
        );
    }

    /**
     * @param array<int, int> $positions Position by item index
     * @return int[] The indexes of the items that share a position
     */
    private function findSharedPositions(array $positions): array
    {
        $counts = array_count_values($positions);
        return array_keys(array_filter($positions, fn (int $position) => $counts[$position] > 1));
    }

    private function createItemsError(string $code, string $message, string $field): ApiException
    {
        return new ApiException(422, $code, $message, $field);
    }

    private function createNotFound(): ApiException
    {
        return new ApiException(404, 'not_found', _t(__CLASS__ . '.NOT_FOUND', 'The record does not exist in this relation.'));
    }

    /**
     * @throws ApiException 422 when the ID is not a positive whole number
     */
    private function readID(mixed $id): int
    {
        if (!RecordResolver::isID($id)) {
            throw new ApiException(
                422,
                'validation_failed',
                _t(__CLASS__ . '.ID_INVALID', 'The "ID" field takes a positive whole number.'),
                'ID'
            );
        }
        return (int) $id;
    }

    private function readIDOrNull(array $item): ?int
    {
        return array_key_exists('ID', $item) && RecordResolver::isID($item['ID']) ? (int) $item['ID'] : null;
    }

    /**
     * The viewable row of the entry that the relation list holds, null when there is none.
     */
    private function findRow(RelationList $list, ServedClass $entry, string $childClass, Member $member, string $id): ?DataObject
    {
        try {
            $record = RecordResolver::singleton()->findRecord($entry, $member, $id);
        } catch (ApiException) {
            return null;
        }
        return $record instanceof $childClass && $list->byID($id) ? $record : null;
    }
}
