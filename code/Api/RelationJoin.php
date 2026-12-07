<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Validation\ValidationException;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DataQuery;
use SilverStripe\ORM\DB;
use SilverStripe\ORM\FieldType\DBInt;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\ORM\ManyManyThroughList;
use SilverStripe\Security\Member;
use Throwable;

/**
 * The join fields of a many_many or many_many through list: reading, validating, writing, ordering, linking.
 */
class RelationJoin
{
    use Injectable;

    public function isJoinList(DataList $list): bool
    {
        return $list instanceof ManyManyList || $list instanceof ManyManyThroughList;
    }

    /**
     * A plain many_many has its many_many_extraFields, a through relation the db fields of the join class.
     *
     * @return array<string, string> Field spec by field name
     */
    public function getFields(DataList $list): array
    {
        return (array) $list->getExtraFields();
    }

    /**
     * A through join is its own record, so a child read from the list carries it. A plain many_many selects its extra fields onto the child.
     *
     * @return array<string, mixed>
     */
    public function read(DataList $list, DataObject $child): array
    {
        $source = $list instanceof ManyManyThroughList ? $child->getJoin() : $child;
        $values = [];
        foreach ($this->getFields($list) as $name => $spec) {
            $value = $source?->getField($name);
            $values[$name] = Injector::inst()->create($spec, $name) instanceof DBInt && $value !== null ? (int) $value : $value;
        }
        return $values;
    }

    /**
     * The list item of the child with its join fields.
     */
    public function represent(ServedClass $entry, DataList $list, DataObject $child): array
    {
        return RecordRepresenter::singleton()->representListItem($entry, $child) + ['join' => $this->read($list, $child)];
    }

    /**
     * @param array $data Join values by field name
     * @return array The same values
     * @throws ApiException 422 for a key that is not a join field, an array or a non-integer value for an integer field
     */
    public function clean(DataList $list, array $data): array
    {
        $fields = $this->getFields($list);
        foreach ($data as $name => $value) {
            $name = (string) $name;
            if (!isset($fields[$name])) {
                throw new ApiException(422, 'field_not_writable', 'This field cannot be written.', $name);
            }
            if (is_array($value)) {
                throw new ApiException(422, 'field_not_scalar', 'This field takes one value.', $name);
            }
            $isInt = Injector::inst()->create($fields[$name], $name) instanceof DBInt;
            if ($isInt && !(is_int($value) || (is_string($value) && preg_match('/^-?[0-9]+$/', $value)))) {
                throw new ApiException(422, 'validation_failed', 'This field takes a whole number.', $name);
            }
        }
        return $data;
    }

    /**
     * @param array $data Cleaned join values
     * @throws ApiException 422 when the join record of a through relation fails its own validation
     */
    public function write(DataList $list, DataObject $child, array $data): void
    {
        if (!$data) {
            return;
        }
        if ($list instanceof ManyManyThroughList) {
            $join = $child->getJoin();
            foreach ($data as $name => $value) {
                $join->$name = $value;
            }
            try {
                $join->write();
            } catch (ValidationException $e) {
                throw new ApiException(422, 'validation_failed', strip_tags($e->getMessage()));
            }
            return;
        }
        $list->setExtraData($child->ID, $data);
    }

    /**
     * add() skips a child that is linked already. A has_many child is moved to the parent, so the user must edit it.
     *
     * @throws ApiException 403, 422
     */
    public function link(DataList $list, DataObject $child, array $data, Member $member): void
    {
        if ($this->isJoinList($list)) {
            $data = $this->clean($list, $data);
        } elseif ($data) {
            throw new ApiException(422, 'field_not_writable', 'This relation has no join fields.', (string) array_key_first($data));
        } elseif (!$child->canEdit($member)) {
            throw new ApiException(403, 'forbidden', 'You cannot edit this record.');
        }
        $this->inTransaction(fn () => $list->add($child, $data));
    }

    /**
     * Orders a join list by the join record's own sort column, then by the child's ID.
     */
    public function sortByJoin(DataList $list, string $sortField): DataList
    {
        $joinTable = $list->getJoinTable();
        $idColumn = DataObject::getSchema()->sqlColumnForField($list->dataClass(), 'ID');
        return $list->alterDataQuery(function (DataQuery $query) use ($joinTable, $sortField, $idColumn) {
            $query->sort("\"{$joinTable}\".\"{$sortField}\"", 'ASC')->sort($idColumn, 'ASC', false);
        });
    }

    /**
     * The positions are final and 1-based among the linked children, the others keep their order around them.
     *
     * @param array<string, int> $positions Position by child ID
     */
    public function applyPositions(DataList $list, string $sortField, array $positions): void
    {
        if (!$positions) {
            return;
        }
        $order = [];
        foreach ($this->sortByJoin($list, $sortField)->toArray() as $child) {
            $order[(string) $child->ID] = $child;
        }
        $ids = array_values(array_diff(array_keys($order), array_map('strval', array_keys($positions))));
        asort($positions);
        foreach (array_keys($positions) as $id) {
            array_splice($ids, min($positions[$id] - 1, count($ids)), 0, [(string) $id]);
        }
        foreach ($ids as $offset => $id) {
            if ((int) ($this->read($list, $order[$id])[$sortField] ?? 0) !== $offset + 1) {
                $this->write($list, $order[$id], [$sortField => $offset + 1]);
            }
        }
    }

    /**
     * Database::withTransaction() catches only Exception, so a PHP Error would leave the transaction open.
     */
    public function inTransaction(callable $callback): void
    {
        $conn = DB::get_conn();
        $conn->transactionStart();
        try {
            $callback();
            $conn->transactionEnd();
        } catch (Throwable $e) {
            $conn->transactionRollback();
            throw $e;
        }
    }
}
