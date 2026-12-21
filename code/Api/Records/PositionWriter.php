<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Core\Convert;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\Queries\SQLUpdate;
use SilverStripe\ORM\RelationList;

/**
 * Moves rows to 1-based positions among their siblings and renumbers the siblings from 1.
 */
class PositionWriter
{
    use Injectable;

    /**
     * @throws ApiException 422 when the value is not a whole number from 1
     */
    public function parsePosition(mixed $value, string $key): int
    {
        if (!is_int($value) || $value < 1) {
            throw new ApiException(
                422,
                'validation_failed',
                _t(__CLASS__ . '.INVALID_POSITION', 'The "{key}" field takes a whole number from 1.', ['key' => $key]),
                $key
            );
        }
        return $value;
    }

    /**
     * The final order: the moved rows at their positions, a position past the end meaning last, and the other rows
     * around them in their current order.
     *
     * @param string[] $ids The sibling IDs in their current order
     * @param array<int|string, int> $positions Position by ID of each moved row
     * @return string[]
     */
    public function arrange(array $ids, array $positions): array
    {
        $moved = array_map('strval', array_keys($positions));
        $order = array_values(array_filter($ids, fn (string $id) => !in_array($id, $moved, true)));
        asort($positions);
        foreach ($positions as $id => $position) {
            array_splice($order, min($position, count($order) + 1) - 1, 0, [(string) $id]);
        }
        return $order;
    }

    /**
     * Moves one row among the rows of its class that share its group field.
     */
    public function moveRecord(ServedClass $entry, DataObject $record, int $position): void
    {
        $sortField = $entry->getExplicitSort() ?? '';
        $groupField = $entry->getGroupField() ?? '';
        $siblings = DataObject::get($entry->getClassName())
            ->filter($groupField, $record->getField($groupField))
            ->sort([$sortField => 'ASC', 'ID' => 'ASC']);
        $order = $this->arrange(array_map('strval', $siblings->column('ID')), [(string) $record->ID => $position]);
        $this->writeRecordOrder($entry->getClassName(), $sortField, $order);
    }

    /**
     * @param string[] $order IDs, whose index plus 1 becomes the value of the sort field
     */
    public function writeRecordOrder(string $class, string $sortField, array $order): void
    {
        $table = DataObject::getSchema()->tableForField($class, $sortField);
        foreach ($order as $index => $id) {
            SQLUpdate::create(
                Convert::symbol2sql($table),
                [Convert::symbol2sql($sortField) => $index + 1],
                [Convert::symbol2sql('ID') . ' = ?' => $id]
            )->execute();
        }
    }

    /**
     * Moves children of a many_many among the linked children, by the join column that names the sort.
     *
     * @param array<int|string, int> $positions Position by child ID
     */
    public function moveLinked(DataObject $parent, string $name, RelationList $list, string $sortField, array $positions): void
    {
        $order = $this->arrange(
            array_map('strval', $list->sort([$sortField => 'ASC', 'ID' => 'ASC'])->column('ID')),
            $positions
        );
        $schema = DataObject::getSchema();
        $component = $schema->manyManyComponent($parent::class, $name);
        $join = class_exists($component['join']) ? $schema->tableName($component['join']) : $component['join'];
        foreach ($order as $index => $childID) {
            SQLUpdate::create(
                Convert::symbol2sql($join),
                [Convert::symbol2sql($sortField) => $index + 1],
                [
                    Convert::symbol2sql($component['parentField']) . ' = ?' => $parent->ID,
                    Convert::symbol2sql($component['childField']) . ' = ?' => $childID,
                ]
            )->execute();
        }
    }
}
