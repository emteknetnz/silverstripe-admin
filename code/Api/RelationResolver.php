<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;

/**
 * Finds the served child entry of a has_many or many_many of a record, and the classes a child of it may have.
 */
class RelationResolver
{
    use Injectable;

    /**
     * The relation a name stands for, as Foo or FooID for a has_one, and its target class.
     *
     * @return array{string, string, string}|null The relation name, its kind (has_one, has_many or many_many) and its
     * target class, null when the name is no relation of the record
     */
    public function findTarget(DataObject $record, string $name): ?array
    {
        $schema = DataObject::getSchema();
        $class = $record::class;
        $hasOneName = preg_replace('/ID$/', '', $name);
        if ($hasOneName !== '' && $schema->hasOneComponent($class, $hasOneName)) {
            return [$hasOneName, 'has_one', $schema->hasOneComponent($class, $hasOneName)];
        }
        if ($schema->hasManyComponent($class, $name)) {
            return [$name, 'has_many', $schema->hasManyComponent($class, $name)];
        }
        $manyMany = $schema->manyManyComponent($class, $name);
        return $manyMany ? [$name, 'many_many', $manyMany['childClass']] : null;
    }

    /**
     * @return array{string, ServedClass}|null The kind (has_many or many_many) and the child's entry, null when the
     * name is no relation of the record or its child class is not served by an entry that is not context only
     */
    public function findChildEntry(DataObject $record, string $name): ?array
    {
        $schema = DataObject::getSchema();
        $childClass = $schema->hasManyComponent($record::class, $name);
        $kind = 'has_many';
        if (!$childClass) {
            $childClass = $schema->manyManyComponent($record::class, $name)['childClass'] ?? null;
            $kind = 'many_many';
        }
        if (!$childClass) {
            return null;
        }
        foreach (ResourceRegistry::singleton()->getServedClasses() as $entry) {
            if (!$entry->isContextOnly() && $entry->isServedClassName($childClass)) {
                return [$kind, $entry];
            }
        }
        return null;
    }

    /**
     * The served classes a child may have: those the entry creates, narrowed by the parent's getApiRelationChildTypes()
     * and by canCreate() with the parent in the context.
     *
     * @return string[]
     */
    public function listChildTypes(ApiContext $context, string $name, ServedClass $childEntry): array
    {
        $classes = $childEntry->getCreatableClassNames();
        $parent = $context->getRecord();
        $allowed = $parent->hasMethod('getApiRelationChildTypes')
            ? $parent->getApiRelationChildTypes($name, $context->getMember())
            : null;
        if ($allowed !== null) {
            $classes = array_filter($classes, fn (string $className) => in_array($className, $allowed, true));
        }
        return array_values(array_filter(
            $classes,
            fn (string $className) => $className::singleton()->canCreate($context->getMember(), ['Parent' => $parent])
        ));
    }

    /**
     * The route segment of a relation: its name converted like a resource name
     */
    public function createSegment(string $name): string
    {
        return strtolower(preg_replace('/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/', '-', $name));
    }
}
