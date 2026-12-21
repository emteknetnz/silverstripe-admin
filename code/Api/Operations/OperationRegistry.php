<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use LogicException;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injectable;

/**
 * Reads the operations list (a list, not a map, so two entries of one name are detectable) and validates every entry.
 */
class OperationRegistry
{
    use Injectable;
    use Configurable;

    private static array $operations = [];

    /**
     * The definitions built from $cachedConfig, so a caller that asks twice gets the same objects
     *
     * @var OperationDefinition[]
     */
    private array $cachedDefinitions = [];

    private ?array $cachedConfig = null;

    /**
     * @return OperationDefinition[]
     * @throws LogicException When an entry is not valid
     */
    public function getOperations(): array
    {
        $operations = static::config()->get('operations');
        if ($this->cachedConfig !== $operations) {
            $this->cachedDefinitions = $this->createDefinitions($operations);
            $this->cachedConfig = $operations;
        }
        return $this->cachedDefinitions;
    }

    public function isDeclared(string $name): bool
    {
        foreach ($this->getOperations() as $definition) {
            if ($definition->getName() === $name) {
                return true;
            }
        }
        return false;
    }

    /**
     * The record operation of that name that covers the class.
     */
    public function findRecordOperation(string $name, string $className): ?OperationDefinition
    {
        foreach ($this->getOperations() as $definition) {
            if (!$definition->isCollection() && $definition->getName() === $name && $definition->covers($className)) {
                return $definition;
            }
        }
        return null;
    }

    /**
     * The collection operation of that name that covers the resource's class.
     */
    public function findCollectionOperation(string $name, string $className): ?OperationDefinition
    {
        foreach ($this->getOperations() as $definition) {
            if ($definition->isCollection() && $definition->getName() === $name && $definition->covers($className)) {
                return $definition;
            }
        }
        return null;
    }

    /**
     * Whether a record operation of that name applies to some record of the resource's class.
     */
    public function isRecordOperationOfResource(string $name, string $className): bool
    {
        foreach ($this->findForResource($className, false) as $definition) {
            if ($definition->getName() === $name) {
                return true;
            }
        }
        return false;
    }

    /**
     * The record operations that cover a record of the class.
     *
     * @return OperationDefinition[]
     */
    public function findRecordOperationsFor(string $className): array
    {
        return array_values(array_filter(
            $this->getOperations(),
            fn (OperationDefinition $definition) => !$definition->isCollection() && $definition->covers($className)
        ));
    }

    /**
     * The record operations that apply to some record of the resource's class: those that cover it, or a subclass of it.
     * The collection operations are those that cover it, the rule findCollectionOperation() applies.
     *
     * @return OperationDefinition[]
     */
    public function findForResource(string $className, bool $isCollection): array
    {
        return array_values(array_filter(
            $this->getOperations(),
            fn (OperationDefinition $definition) => $definition->isCollection() === $isCollection
                && ($isCollection ? $definition->covers($className) : $this->isRelatedToClass($definition, $className))
        ));
    }

    /**
     * @return OperationDefinition[]
     */
    private function createDefinitions(array $operations): array
    {
        $definitions = [];
        foreach ($operations as $config) {
            $definition = OperationDefinition::create($config);
            $name = $definition->getName();
            foreach ($definition->getClasses() as $class) {
                if (!$this->isServed($class)) {
                    throw new LogicException("Operation $name names the class $class, which no resource serves");
                }
                $variant = $definition->getVariant();
                $entry = ResourceRegistry::singleton()->findForClass($class);
                if ($variant !== '' && $entry && !$entry->getVariant($variant)) {
                    throw new LogicException("Operation $name names the variant $variant, which the resource of $class does not declare");
                }
            }
            foreach ($definitions as $other) {
                if ($other->getName() === $name && $this->isOverlapping($other, $definition)) {
                    throw new LogicException("Two operations named $name apply to the same class, so one would be unreachable");
                }
            }
            $definitions[] = $definition;
        }
        return $definitions;
    }

    private function isRelatedToClass(OperationDefinition $definition, string $className): bool
    {
        foreach ($definition->getClasses() as $class) {
            if ($this->isRelatedClass($className, $class)) {
                return true;
            }
        }
        return false;
    }

    private function isServed(string $className): bool
    {
        foreach (ResourceRegistry::singleton()->getServedClasses() as $entry) {
            if ($this->isRelatedClass($className, $entry->getClassName())) {
                return true;
            }
        }
        return false;
    }

    private function isOverlapping(OperationDefinition $first, OperationDefinition $second): bool
    {
        foreach ($first->getClasses() as $class) {
            foreach ($second->getClasses() as $other) {
                if ($this->isRelatedClass($class, $other)) {
                    return true;
                }
            }
        }
        return false;
    }

    private function isRelatedClass(string $first, string $second): bool
    {
        return is_a($first, $second, true) || is_a($second, $first, true);
    }
}
