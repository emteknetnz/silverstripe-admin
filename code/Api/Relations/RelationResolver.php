<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Relations;

use LogicException;
use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ModuleRouteRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Api\ServedClass;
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
     * @return array{string, string}|null The kind (has_many or many_many) and the target class of a has_many or
     * many_many of the class, null when the name is neither
     */
    public function findChildClass(string $class, string $name): ?array
    {
        $schema = DataObject::getSchema();
        $childClass = $schema->hasManyComponent($class, $name);
        if ($childClass) {
            return ['has_many', $childClass];
        }
        $childClass = $schema->manyManyComponent($class, $name)['childClass'] ?? null;
        return $childClass ? ['many_many', $childClass] : null;
    }

    /**
     * @return array{string, ServedClass}|null The kind (has_many or many_many) and the child's entry, null when the
     * name is no relation of the record or its child class is not served by an entry that is not context only
     */
    public function findChildEntry(DataObject $record, string $name): ?array
    {
        $child = $this->findChildClass($record::class, $name);
        if (!$child) {
            return null;
        }
        $entry = $this->findEntryForClass($child[1], ResourceRegistry::singleton()->getServedClasses());
        return $entry ? [$child[0], $entry] : null;
    }

    /**
     * The relation that a route segment names, for a record whose child class a served entry serves.
     *
     * @return array{string, string, string, ServedClass}|null The relation name, its kind, its target class and the
     * child's entry, null when the segment is a route word or names no such relation
     */
    public function findBySegment(DataObject $record, string $segment): ?array
    {
        if (in_array($segment, ModuleRouteRegistry::ROUTE_WORDS, true)) {
            return null;
        }
        foreach ($this->listRelationNames($record::class) as $name) {
            if ($this->createSegment($name) === $segment) {
                $child = $this->findChildClass($record::class, $name);
                $entry = $child ? $this->findEntryForClass($child[1], ResourceRegistry::singleton()->getServedClasses()) : null;
                return $entry ? [$name, $child[0], $child[1], $entry] : null;
            }
        }
        return null;
    }

    /**
     * @param array<string, ServedClass> $entries Every entry of the registry
     * @throws LogicException When two relations of the entry's class, with served child classes, share a segment
     */
    public function checkSegmentsDistinct(ServedClass $entry, array $entries): void
    {
        $segments = [];
        foreach ($this->listRelationNames($entry->getClassName()) as $name) {
            $child = $this->findChildClass($entry->getClassName(), $name);
            if (!$child || !$this->findEntryForClass($child[1], $entries)) {
                continue;
            }
            $segment = $this->createSegment($name);
            if (isset($segments[$segment])) {
                throw new LogicException(
                    "Served class {$entry->getClassName()} has the relations {$segments[$segment]} and $name, which both become the segment $segment"
                );
            }
            $segments[$segment] = $name;
        }
    }

    /**
     * @return string[] The names of the has_many and many_many relations of the class
     */
    private function listRelationNames(string $class): array
    {
        $singleton = DataObject::singleton($class);
        return array_map('strval', array_merge(array_keys($singleton->hasMany()), array_keys($singleton->manyMany())));
    }

    /**
     * @param array<string, ServedClass> $entries
     */
    private function findEntryForClass(string $class, array $entries): ?ServedClass
    {
        foreach ($entries as $entry) {
            if (!$entry->isContextOnly() && $entry->isServedClassName($class)) {
                return $entry;
            }
        }
        return null;
    }

    /**
     * The creatable classes of the child entry, narrowed by the parent's getApiRelationChildTypes().
     *
     * @return string[]
     */
    public function listAllowedClasses(ApiContext $context, string $name, ServedClass $childEntry): array
    {
        $classes = $childEntry->getCreatableClassNames();
        $parent = $context->getRecord();
        $allowed = $parent->hasMethod('getApiRelationChildTypes')
            ? $parent->getApiRelationChildTypes($name, $context->getMember())
            : null;
        if ($allowed === null) {
            return $classes;
        }
        return array_values(array_filter($classes, fn (string $className) => in_array($className, $allowed, true)));
    }

    /**
     * The served classes a child may have: those the entry creates, narrowed by the parent's getApiRelationChildTypes()
     * and by canCreate() with the parent in the context.
     *
     * @return string[]
     */
    public function listChildTypes(ApiContext $context, string $name, ServedClass $childEntry): array
    {
        return array_values(array_filter(
            $this->listAllowedClasses($context, $name, $childEntry),
            fn (string $className) => $this->canCreateBelow($context, $className)
        ));
    }

    /**
     * Whether canCreate() of the class allows the member, with the parent in the context.
     */
    public function canCreateBelow(ApiContext $context, string $className): bool
    {
        return $className::singleton()->canCreate($context->getMember(), ['Parent' => $context->getRecord()]);
    }

    /**
     * The route segment of a relation: its name converted like a resource name
     */
    public function createSegment(string $name): string
    {
        return strtolower(preg_replace('/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/', '-', $name));
    }
}
