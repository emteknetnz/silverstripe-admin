<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Relations;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Admin\Api\Records\RecordResolver;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Forms\FormField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\FieldType\DBBoolean;
use SilverStripe\ORM\FieldType\DBDecimal;
use SilverStripe\ORM\FieldType\DBEnum;
use SilverStripe\ORM\FieldType\DBFloat;
use SilverStripe\ORM\FieldType\DBInt;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\ORM\ManyManyThroughList;
use SilverStripe\ORM\RelationList;

/**
 * Reads and writes the children of a has_many or many_many of a record, and the join fields of a many_many.
 */
class RelationWriter
{
    use Injectable;

    /**
     * The parent's own form is the authority: a write needs the right to edit the parent and a relation field that is
     * not read-only, a read needs the field only. The names are taken from the form before its grids are replaced.
     *
     * @throws ApiException 403 when the form does not offer the relation
     */
    public function checkOffered(ApiContext $parent, string $name, bool $isWrite): void
    {
        $field = null;
        ServedFormFactory::singleton()->createRawFields($parent)->recursiveWalk(function (FormField $candidate) use ($name, &$field) {
            if ($candidate->getName() === $name) {
                $field ??= $candidate;
            }
        });
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        $skipsWriteCheck = Sabotage::isOn('relation-write-skips-check');
        if (!$field || ($isWrite && !$skipsWriteCheck && (!$parent->canEdit() || $field->isReadonly() || $field->isDisabled()))) {
            throw new ApiException(
                403,
                'forbidden',
                _t(__CLASS__ . '.FORBIDDEN_RELATION', 'You cannot use this relation of the record.')
            );
        }
    }

    /**
     * The API keys that a create below the parent refuses, because the URL names the parent: the foreign key of a
     * has_many, and its class field when the has_one is polymorphic. A many_many has none.
     *
     * @return string[]
     */
    public function findForeignKeys(DataObject $parent, string $name): array
    {
        if (!DataObject::getSchema()->hasManyComponent($parent::class, $name)) {
            return [];
        }
        $polymorphic = false;
        $joinField = DataObject::getSchema()->getRemoteJoinField($parent::class, $name, 'has_many', $polymorphic);
        return $polymorphic ? [$joinField, preg_replace('/ID$/', 'Class', $joinField)] : [$joinField];
    }

    /**
     * @param array<string, mixed> $data The body of a create below the parent
     * @throws ApiException 422 when the body holds a foreign key
     */
    public function checkNoForeignKey(DataObject $parent, string $name, array $data): void
    {
        foreach ($this->findForeignKeys($parent, $name) as $key) {
            if (array_key_exists($key, $data)) {
                throw new ApiException(
                    422,
                    'field_not_writable',
                    _t(__CLASS__ . '.FOREIGN_KEY', 'The "{key}" field is set by the address of the parent.', ['key' => $key]),
                    $key
                );
            }
        }
    }

    /**
     * An unsaved child of the relation, after the class rules and the canCreate() check with the parent in the context.
     * A has_many child has its foreign key set, so the checks of its form read the parent.
     *
     * @throws ApiException 422 for a class that is missing, not served, not creatable or not allowed by the parent, 403 when canCreate() fails
     */
    public function createChild(ApiContext $parent, string $name, ServedClass $childEntry, ?string $class): DataObject
    {
        $record = RecordResolver::singleton()->createNewRecord($childEntry, $class);
        $resolver = RelationResolver::singleton();
        if (!in_array($record::class, $resolver->listAllowedClasses($parent, $name, $childEntry), true)) {
            throw new ApiException(
                422,
                'class_not_allowed',
                _t(__CLASS__ . '.CLASS_NOT_ALLOWED', 'The parent does not allow this class.'),
                'ClassName'
            );
        }
        if (!$childEntry->hasPermission($parent->getMember()) || !$resolver->canCreateBelow($parent, $record::class)) {
            throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_CREATE', 'You cannot create this record.'));
        }
        $keys = $this->findForeignKeys($parent->getRecord(), $name);
        if ($keys) {
            $record->setField($keys[0], $parent->getRecord()->ID);
        }
        if (isset($keys[1])) {
            $record->setField($keys[1], $parent->getRecord()::class);
        }
        return $record;
    }

    /**
     * The list item of a linked child with its join fields, read through the relation again so it shows what is stored.
     *
     * @return array<string, mixed>
     */
    public function representLinked(ApiContext $parent, string $kind, string $name, ServedClass $childEntry, string $childID): array
    {
        $list = $this->createList($parent->getRecord(), $kind, $name);
        $fresh = $list->byID($childID);
        $item = RecordRepresenter::singleton()->representListItem($childEntry, $fresh, $parent->getMember(), false);
        $fields = $this->findJoinFields($list);
        return $fields ? $item + ['join' => $this->readJoin($list, $fresh, $fields)] : $item;
    }

    /**
     * The relation's own list, not a method of the model that widens it, such as the members of a group's child groups.
     */
    public function createList(DataObject $parent, string $kind, string $name): RelationList
    {
        return $kind === 'many_many' ? $parent->getManyManyComponents($name) : $parent->getComponents($name);
    }

    /**
     * The order of a relation list when the request names none: a many_many by the join column that its entry names,
     * a has_many by the sort of its child's entry.
     *
     * @return array<string, string> Column and direction
     */
    public function createDefaultOrder(ApiContext $parent, ServedClass $childEntry, string $name, RelationList $list): array
    {
        if (!$list instanceof ManyManyList && !$list instanceof ManyManyThroughList) {
            $sort = $childEntry->getExplicitSort();
            return $sort ? [$sort => 'ASC'] : [];
        }
        $sort = $parent->getEntry()->getRelationSort($name);
        if (!$sort) {
            return [];
        }
        // A through list selects the join record's columns under the alias <table>_<column>
        return [($list instanceof ManyManyThroughList ? $list->getJoinTable() . '_' : '') . $sort => 'ASC'];
    }

    /**
     * The join fields of a many_many by name and field spec: its many_many_extraFields, or the db fields of the join
     * class of a many_many through. A has_many has none.
     *
     * @return array<string, string>
     */
    public function findJoinFields(RelationList $list): array
    {
        return $list instanceof ManyManyList || $list instanceof ManyManyThroughList ? $list->getExtraFields() : [];
    }

    /**
     * The typed values of the join fields of a child that was read through the list.
     *
     * @param array<string, string> $fields From findJoinFields()
     * @return array<string, mixed>
     */
    public function readJoin(RelationList $list, DataObject $child, array $fields): array
    {
        $representer = RecordRepresenter::singleton();
        $source = $list instanceof ManyManyThroughList ? $child->getJoin() : $child;
        $join = [];
        foreach ($fields as $name => $spec) {
            $field = $list instanceof ManyManyThroughList
                ? $source?->dbObject($name)
                : Injector::inst()->create($spec, $name)->setValue($child->getField($name));
            $join[$name] = $field ? $representer->readTypedValue($field) : null;
        }
        return $join;
    }

    /**
     * @param array<string, mixed> $data The decoded body
     * @param array<string, string> $fields From findJoinFields()
     * @return array<string, mixed> The values to write, one per join field sent
     * @throws ApiException 422 for a key that is no join field, an array value or a value the field type refuses
     */
    public function parseJoin(array $data, array $fields): array
    {
        $values = [];
        foreach ($data as $key => $value) {
            $key = (string) $key;
            if (!isset($fields[$key])) {
                throw new ApiException(
                    422,
                    'field_not_writable',
                    _t(__CLASS__ . '.FIELD_NOT_WRITABLE', 'The "{key}" field is not a join field of this relation.', ['key' => $key]),
                    $key
                );
            }
            if (is_array($value)) {
                throw new ApiException(
                    422,
                    'field_not_scalar',
                    _t(__CLASS__ . '.FIELD_NOT_SCALAR', 'The "{key}" field takes one value.', ['key' => $key]),
                    $key
                );
            }
            if (!$this->isValidValue(Injector::inst()->create($fields[$key], $key), $value)) {
                throw new ApiException(
                    422,
                    'validation_failed',
                    _t(__CLASS__ . '.INVALID_VALUE', 'The value of the "{key}" field is not valid.', ['key' => $key]),
                    $key
                );
            }
            $values[$key] = $value;
        }
        return $values;
    }

    /**
     * Adds the child to the relation. A child that is already in it keeps its join values, so a repeat changes nothing.
     *
     * @param array<string, mixed> $values From parseJoin()
     */
    public function link(RelationList $list, DataObject $child, array $values): void
    {
        if (!$list->byID($child->ID)) {
            $list instanceof ManyManyList || $list instanceof ManyManyThroughList ? $list->add($child, $values) : $list->add($child);
        }
    }

    /**
     * Writes the join values of a child that is in a many_many. A through join record is written as a record, so its
     * own validation runs.
     *
     * @param array<string, mixed> $values From parseJoin()
     */
    public function updateJoin(ManyManyList|ManyManyThroughList $list, DataObject $child, array $values): void
    {
        if ($values) {
            $list->add($child, $values);
        }
    }

    private function isValidValue(object $field, mixed $value): bool
    {
        return match (true) {
            $value === null => true,
            $field instanceof DBBoolean => is_bool($value) || in_array($value, [0, 1, '0', '1'], true),
            $field instanceof DBInt => is_int($value) || (is_string($value) && preg_match('/^-?[0-9]+$/', $value) === 1),
            $field instanceof DBFloat, $field instanceof DBDecimal => is_int($value) || is_float($value) || (is_string($value) && is_numeric($value)),
            $field instanceof DBEnum => is_string($value) && isset($field->enumValues()[$value]),
            default => true,
        };
    }
}
