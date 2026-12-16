<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use LogicException;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;

/**
 * One validated entry of the ActionRegistry actions list.
 */
class ActionDefinition
{
    use Injectable;

    /**
     * @param array{name?: string, classes?: string[], can?: string, handler?: string, fields?: string[], needs_body?: bool, collection?: bool, writes_live?: bool, confirm?: string, variant?: string} $config
     * @throws LogicException When the entry is not valid
     */
    public function __construct(private array $config)
    {
        $name = $config['name'] ?? '';
        if (!is_string($name) || $name === '') {
            throw new LogicException('An action entry has no name');
        }
        if (!is_array($config['classes'] ?? null) || !$config['classes']) {
            throw new LogicException("Action $name declares no classes");
        }
        if (!is_string($config['can'] ?? null) || $config['can'] === '') {
            throw new LogicException("Action $name declares no can*() method");
        }
        $handler = $config['handler'] ?? '';
        if (!is_string($handler) || !class_exists($handler)) {
            throw new LogicException("Action $name names the handler $handler, which does not exist");
        }
        if ($this->isCollection()) {
            if (!is_a($handler, CollectionActionHandler::class, true)) {
                throw new LogicException("Handler $handler of action $name is not a CollectionActionHandler");
            }
        } elseif (!method_exists($handler, 'handle')) {
            throw new LogicException("Handler $handler of action $name has no handle() method");
        }
        $confirm = $config['confirm'] ?? null;
        if ($confirm !== null && (!is_string($confirm) || $confirm === '')) {
            throw new LogicException("Action $name declares a confirm method that is not a name");
        }
        $variant = $config['variant'] ?? null;
        if ($variant !== null && (!is_string($variant) || $variant === '')) {
            throw new LogicException("Action $name declares a variant that is not a name");
        }
        foreach ($config['classes'] as $class) {
            if (!is_string($class) || !is_a($class, DataObject::class, true)) {
                throw new LogicException("Action $name names the class " . (is_string($class) ? $class : gettype($class)) . ', which is not a DataObject class');
            }
            if (!$class::singleton()->hasMethod($config['can'])) {
                throw new LogicException("Action $name needs the method {$config['can']}() that $class does not have");
            }
            if ($confirm !== null && !$class::singleton()->hasMethod($confirm)) {
                throw new LogicException("Action $name needs the method $confirm() that $class does not have");
            }
        }
    }

    public function getName(): string
    {
        return $this->config['name'];
    }

    /**
     * @return string[]
     */
    public function getClasses(): array
    {
        return $this->config['classes'];
    }

    public function getCan(): string
    {
        return $this->config['can'];
    }

    public function getHandler(): string
    {
        return $this->config['handler'];
    }

    /**
     * @return string[] The model fields that the action changes
     */
    public function getFields(): array
    {
        return $this->config['fields'] ?? [];
    }

    /**
     * @return string|null The model method that gives the confirm message of a record, called with the current user
     */
    public function getConfirm(): ?string
    {
        return $this->config['confirm'] ?? null;
    }

    /**
     * @return string The form variant whose fields check the declared fields, '' for the content form
     */
    public function getVariant(): string
    {
        return $this->config['variant'] ?? '';
    }

    public function isCollection(): bool
    {
        return (bool) ($this->config['collection'] ?? false);
    }

    public function needsBody(): bool
    {
        return (bool) ($this->config['needs_body'] ?? true);
    }

    public function isWritingLive(): bool
    {
        return (bool) ($this->config['writes_live'] ?? false);
    }

    /**
     * Whether the action covers the class, as each declared class covers its subclasses.
     */
    public function covers(string $className): bool
    {
        foreach ($this->config['classes'] as $class) {
            if (is_a($className, $class, true)) {
                return true;
            }
        }
        return false;
    }

    /**
     * @return array<string, mixed> The registry entry, for a CollectionActionHandler
     */
    public function toArray(): array
    {
        return $this->config;
    }
}
