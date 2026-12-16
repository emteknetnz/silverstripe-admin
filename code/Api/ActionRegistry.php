<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use LogicException;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injectable;

/**
 * Reads the actions list (a list, not a map, so two entries of one name are detectable) and validates every entry.
 */
class ActionRegistry
{
    use Injectable;
    use Configurable;

    private static array $actions = [];

    /**
     * The definitions built from $cachedConfig, so a caller that asks twice gets the same objects
     *
     * @var ActionDefinition[]
     */
    private array $cachedDefinitions = [];

    private ?array $cachedConfig = null;

    /**
     * @return ActionDefinition[]
     * @throws LogicException When an entry is not valid
     */
    public function getActions(): array
    {
        $actions = static::config()->get('actions');
        if ($this->cachedConfig !== $actions) {
            $this->cachedDefinitions = $this->createDefinitions($actions);
            $this->cachedConfig = $actions;
        }
        return $this->cachedDefinitions;
    }

    public function isDeclared(string $name): bool
    {
        foreach ($this->getActions() as $definition) {
            if ($definition->getName() === $name) {
                return true;
            }
        }
        return false;
    }

    /**
     * The record action of that name that covers the class.
     */
    public function findRecordAction(string $name, string $className): ?ActionDefinition
    {
        foreach ($this->getActions() as $definition) {
            if (!$definition->isCollection() && $definition->getName() === $name && $definition->covers($className)) {
                return $definition;
            }
        }
        return null;
    }

    /**
     * The collection action of that name that covers the resource's class.
     */
    public function findCollectionAction(string $name, string $className): ?ActionDefinition
    {
        foreach ($this->getActions() as $definition) {
            if ($definition->isCollection() && $definition->getName() === $name && $definition->covers($className)) {
                return $definition;
            }
        }
        return null;
    }

    /**
     * Whether a record action of that name applies to some record of the resource's class.
     */
    public function isRecordActionOfResource(string $name, string $className): bool
    {
        foreach ($this->findForResource($className, false) as $definition) {
            if ($definition->getName() === $name) {
                return true;
            }
        }
        return false;
    }

    /**
     * The record actions that cover a record of the class.
     *
     * @return ActionDefinition[]
     */
    public function findRecordActionsFor(string $className): array
    {
        return array_values(array_filter(
            $this->getActions(),
            fn (ActionDefinition $definition) => !$definition->isCollection() && $definition->covers($className)
        ));
    }

    /**
     * The record actions that apply to some record of the resource's class: those that cover it, or a subclass of it.
     * The collection actions are those that cover it, the rule findCollectionAction() applies.
     *
     * @return ActionDefinition[]
     */
    public function findForResource(string $className, bool $isCollection): array
    {
        return array_values(array_filter(
            $this->getActions(),
            fn (ActionDefinition $definition) => $definition->isCollection() === $isCollection
                && ($isCollection ? $definition->covers($className) : $this->isRelatedToClass($definition, $className))
        ));
    }

    /**
     * @return ActionDefinition[]
     */
    private function createDefinitions(array $actions): array
    {
        $definitions = [];
        foreach ($actions as $config) {
            $definition = ActionDefinition::create($config);
            $name = $definition->getName();
            foreach ($definition->getClasses() as $class) {
                if (!$this->isServed($class)) {
                    throw new LogicException("Action $name names the class $class, which no resource serves");
                }
                $variant = $definition->getVariant();
                $entry = ResourceRegistry::singleton()->findForClass($class);
                if ($variant !== '' && $entry && !$entry->getVariant($variant)) {
                    throw new LogicException("Action $name names the variant $variant, which the resource of $class does not declare");
                }
            }
            foreach ($definitions as $other) {
                if ($other->getName() === $name && $this->isOverlapping($other, $definition)) {
                    throw new LogicException("Two actions named $name apply to the same class, so one would be unreachable");
                }
            }
            $definitions[] = $definition;
        }
        return $definitions;
    }

    private function isRelatedToClass(ActionDefinition $definition, string $className): bool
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

    private function isOverlapping(ActionDefinition $first, ActionDefinition $second): bool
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
