<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\RequestHandler;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Validation\ValidationException;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DB;
use Throwable;

/**
 * PATCH /<resource>/<id>/<relation> with {"items": [...]}: edits and creates rows of a has_many in one transaction.
 */
class RelationBatch
{
    use Injectable;

    private const MAX_ITEMS = 100;

    /**
     * @return array[] The full representation of each row, in request order
     * @throws ApiException|ApiErrors 422, or 403, 404 for an item, and nothing is written
     */
    public function write(ApiContext $parent, string $name, ServedClass $childEntry, array $data, RequestHandler $controller): array
    {
        $resolver = RelationResolver::singleton();
        $list = $resolver->getList($parent, $name);
        if (RelationJoin::singleton()->isJoinList($list)) {
            return $this->writeJoinRows($parent, $name, $childEntry, $data, $list);
        }
        $items = $this->readItems($data, $childEntry->getSortField());
        $contexts = [];
        $errors = [];
        foreach ($items as $index => $item) {
            try {
                $contexts[$index] = $this->resolveItem($parent, $name, $childEntry, $item);
            } catch (ApiException $e) {
                $errors[] = $this->createError($e, $index, $item['ID'] ?? null);
            }
        }
        if ($errors) {
            throw new ApiErrors($this->createStatus($errors), $errors);
        }
        $conn = DB::get_conn();
        $conn->transactionStart();
        try {
            $positions = [];
            foreach ($items as $index => $item) {
                $sortField = $childEntry->getSortField();
                if (isset($item[$sortField])) {
                    $positions[$index] = $item[$sortField];
                }
                unset($item['ID'], $item['ClassName'], $item[$sortField]);
                $row = $contexts[$index]->getRecord();
                if (!$item && $row->exists()) {
                    continue;
                }
                try {
                    $form = ServedFormFactory::singleton()->createForm($contexts[$index], $controller);
                    RecordWriter::singleton()->write($contexts[$index], $form, $item);
                } catch (ApiException $e) {
                    $errors[] = $this->createError($e, $index, $items[$index]['ID'] ?? null);
                } catch (ValidationException $e) {
                    $errors[] = ['type' => 'error', 'code' => 'validation_failed', 'value' => strip_tags($e->getMessage()), 'index' => $index]
                        + (isset($items[$index]['ID']) ? ['id' => $items[$index]['ID']] : []);
                }
            }
            if ($errors) {
                throw new ApiErrors($this->createStatus($errors), $errors);
            }
            $this->applyPositions($resolver->getList($parent, $name), $childEntry->getSortField(), $contexts, $positions);
            $conn->transactionEnd();
        } catch (Throwable $e) {
            $conn->transactionRollback();
            throw $e;
        }
        $result = [];
        foreach ($contexts as $context) {
            $fresh = DataObject::get($childEntry->getClassName())->byID($context->getRecord()->ID);
            $freshContext = ApiContext::create($context->getMember(), $childEntry, $fresh, '', false);
            $result[] = RecordRepresenter::singleton()->represent($freshContext, ServedFormFactory::singleton()->createForm($freshContext, $controller));
        }
        return $result;
    }

    /**
     * Join rows of a many_many: an item is the child's ID and join fields. Every item is tried before the rollback.
     *
     * @return array[] The list item of each child with its join fields, in request order
     */
    private function writeJoinRows(ApiContext $parent, string $name, ServedClass $childEntry, array $data, DataList $list): array
    {
        $join = RelationJoin::singleton();
        $sortField = $parent->getEntry()->getRelationSort($name);
        $items = $this->readItems($data, $sortField);
        $writes = [];
        $positions = [];
        $errors = [];
        foreach ($items as $index => $item) {
            try {
                if (!array_key_exists('ID', $item) || !is_int($item['ID']) || $item['ID'] < 1) {
                    throw new ApiException(422, 'validation_failed', 'The ID must be a positive whole number.', 'ID');
                }
                RelationResolver::singleton()->findChild($parent, $name, $childEntry, (string) $item['ID'], true);
                unset($item['ID']);
                if ($sortField !== '' && array_key_exists($sortField, $item)) {
                    if (!is_int($item[$sortField]) || $item[$sortField] < 1) {
                        throw new ApiException(422, 'validation_failed', 'The position must be a whole number from 1.', $sortField);
                    }
                    $positions[$items[$index]['ID']] = $item[$sortField];
                    unset($item[$sortField]);
                }
                $writes[$index] = $join->clean($list, $item);
            } catch (ApiException $e) {
                $errors[] = $this->createError($e, $index, $items[$index]['ID'] ?? null);
            }
        }
        $join->inTransaction(function () use ($join, $list, $items, $writes, $positions, $sortField, &$errors) {
            foreach ($writes as $index => $values) {
                try {
                    $join->write($list, $list->byID($items[$index]['ID']), $values);
                } catch (ApiException $e) {
                    $errors[] = $this->createError($e, $index, $items[$index]['ID']);
                }
            }
            if ($errors) {
                throw new ApiErrors($this->createStatus($errors), $errors);
            }
            $join->applyPositions($list, $sortField, $positions);
        });
        $result = [];
        foreach ($items as $item) {
            $result[] = $join->represent($childEntry, $list, $list->byID($item['ID']));
        }
        return $result;
    }

    /**
     * @return array[]
     */
    private function readItems(array $data, string $sortField): array
    {
        foreach (array_keys($data) as $key) {
            if ($key !== 'items') {
                throw new ApiException(422, 'field_not_writable', 'Only items can be written.', (string) $key);
            }
        }
        $items = $data['items'] ?? null;
        $ids = is_array($items) ? array_filter(array_column($items, 'ID')) : [];
        $isValid = is_array($items) && array_is_list($items) && count($items) >= 1 && count($items) <= RelationBatch::MAX_ITEMS
            && count(array_filter($items, 'is_array')) === count($items)
            && count(array_unique($ids)) === count($ids);
        if (!$isValid) {
            throw new ApiException(422, 'validation_failed', 'items must hold 1 to 100 objects with no ID twice.', 'items');
        }
        $positions = array_filter(array_column($items, $sortField), 'is_int');
        if (count(array_unique($positions)) !== count($positions)) {
            throw new ApiException(422, 'validation_failed', 'Two items cannot share a position.', $sortField);
        }
        return $items;
    }

    /**
     * Checks one item against its own row and form, before anything is written.
     *
     * @throws ApiException
     */
    private function resolveItem(ApiContext $parent, string $name, ServedClass $childEntry, array $item): ApiContext
    {
        $sortField = $childEntry->getSortField();
        if (array_key_exists($sortField, $item) && (!is_int($item[$sortField]) || $item[$sortField] < 1)) {
            throw new ApiException(422, 'validation_failed', 'The position must be a whole number from 1.', $sortField);
        }
        if (!array_key_exists('ID', $item)) {
            return RelationResolver::singleton()->createChildContext($parent, $name, $childEntry, $item['ClassName'] ?? null);
        }
        if (!is_int($item['ID']) || $item['ID'] < 1) {
            throw new ApiException(422, 'validation_failed', 'The ID must be a positive whole number.', 'ID');
        }
        $member = $parent->getMember();
        $row = RelationResolver::singleton()->getList($parent, $name)->byID($item['ID']);
        if (!$row || !$childEntry->isServedClassName($row->ClassName) || !$row->canView($member)) {
            throw RecordResolver::singleton()->createNotFound();
        }
        $context = ApiContext::create($member, $childEntry, $row, '', false);
        if (!$context->canEdit()) {
            throw new ApiException(403, 'forbidden', 'You cannot edit this record.');
        }
        return $context;
    }

    /**
     * The positions are final and 1-based. The rows that have none keep their current order around them.
     *
     * @param ApiContext[] $contexts
     * @param array<int, int> $positions Position by item index
     */
    private function applyPositions(DataList $siblings, string $sortField, array $contexts, array $positions): void
    {
        if (!$positions) {
            return;
        }
        $order = [];
        foreach ($siblings->sort([$sortField => 'ASC', 'ID' => 'ASC'])->toArray() as $row) {
            $order[$row->ID] = $row;
        }
        $moved = [];
        foreach ($positions as $index => $position) {
            $moved[$contexts[$index]->getRecord()->ID] = $position;
        }
        asort($moved);
        $ids = array_values(array_diff(array_keys($order), array_keys($moved)));
        foreach ($moved as $id => $position) {
            array_splice($ids, min($position - 1, count($ids)), 0, [$id]);
        }
        foreach ($ids as $offset => $id) {
            $row = $order[$id];
            if ((int) $row->$sortField !== $offset + 1) {
                $row->$sortField = $offset + 1;
                $row->write();
            }
        }
    }

    private function createError(ApiException $e, int $index, mixed $id): array
    {
        $error = json_decode($e->getResponse()->getBody(), true)['errors'][0];
        return ['index' => $index] + ($id !== null ? ['id' => $id] : []) + $error;
    }

    private function createStatus(array $errors): int
    {
        $codes = array_column($errors, 'code');
        return in_array('forbidden', $codes, true) ? 403 : (in_array('not_found', $codes, true) ? 404 : 422);
    }
}
