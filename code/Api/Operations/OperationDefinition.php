<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use LogicException;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;

/**
 * One validated entry of the OperationRegistry operations list.
 */
class OperationDefinition
{
    use Injectable;

    /**
     * @param array{name?: string, classes?: string[], can?: string, permission?: string, handler?: string, fields?: string[], needs_body?: bool, collection?: bool, writes_live?: bool, batch?: bool, confirm?: string, label?: string, variant?: string} $config
     * @throws LogicException When the entry is not valid
     */
    public function __construct(private array $config)
    {
        $name = $config['name'] ?? '';
        if (!is_string($name) || $name === '') {
            throw new LogicException('An operation entry has no name');
        }
        if ($name === 'export') {
            throw new LogicException('An operation cannot be named export, which is the route of a list export');
        }
        if (!is_array($config['classes'] ?? null) || !$config['classes']) {
            throw new LogicException("Operation $name declares no classes");
        }
        $permission = $config['permission'] ?? null;
        if ($permission !== null) {
            if (!is_string($permission) || $permission === '') {
                throw new LogicException("Operation $name declares a permission that is not a code");
            }
            if (isset($config['can'])) {
                throw new LogicException("Operation $name declares both a permission and a can*() method");
            }
            if (!($config['collection'] ?? false)) {
                throw new LogicException("Operation $name declares a permission but is not a collection operation");
            }
        } elseif (!is_string($config['can'] ?? null) || $config['can'] === '') {
            throw new LogicException("Operation $name declares no can*() method");
        }
        $handler = $config['handler'] ?? '';
        if (!is_string($handler) || !class_exists($handler)) {
            throw new LogicException("Operation $name names the handler $handler, which does not exist");
        }
        if ($this->isCollection()) {
            if (!is_a($handler, CollectionOperationHandler::class, true)) {
                throw new LogicException("Handler $handler of operation $name is not a CollectionOperationHandler");
            }
        } elseif (!is_a($handler, RecordOperationHandler::class, true)) {
            throw new LogicException("Handler $handler of operation $name is not a RecordOperationHandler");
        }
        $confirm = $config['confirm'] ?? null;
        if ($confirm !== null && (!is_string($confirm) || $confirm === '')) {
            throw new LogicException("Operation $name declares a confirm method that is not a name");
        }
        $label = $config['label'] ?? null;
        if ($label !== null && (!is_string($label) || $label === '')) {
            throw new LogicException("Operation $name declares a label method that is not a name");
        }
        $variant = $config['variant'] ?? null;
        if ($variant !== null && (!is_string($variant) || $variant === '')) {
            throw new LogicException("Operation $name declares a variant that is not a name");
        }
        foreach ($config['classes'] as $class) {
            if (!is_string($class) || !is_a($class, DataObject::class, true)) {
                throw new LogicException("Operation $name names the class " . (is_string($class) ? $class : gettype($class)) . ', which is not a DataObject class');
            }
            if ($permission === null && !$class::singleton()->hasMethod($config['can'])) {
                throw new LogicException("Operation $name needs the method {$config['can']}() that $class does not have");
            }
            if ($confirm !== null && !$class::singleton()->hasMethod($confirm)) {
                throw new LogicException("Operation $name needs the method $confirm() that $class does not have");
            }
            if ($label !== null && !$class::singleton()->hasMethod($label)) {
                throw new LogicException("Operation $name needs the method $label() that $class does not have");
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

    /**
     * @return string|null The permission code that a collection operation needs in place of a can*() method
     */
    public function getPermission(): ?string
    {
        return $this->config['permission'] ?? null;
    }

    public function getHandler(): string
    {
        return $this->config['handler'];
    }

    /**
     * @return string[] The model fields that the operation changes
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
     * @return string|null The model method that gives the translated name, called on a singleton of a declared class
     */
    public function getLabel(): ?string
    {
        return $this->config['label'] ?? null;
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

    /**
     * @return bool Whether POST /<resource>:<operation> runs the operation on each record of a batch
     */
    public function isBatchable(): bool
    {
        return (bool) ($this->config['batch'] ?? true);
    }

    public function isWritingLive(): bool
    {
        return (bool) ($this->config['writes_live'] ?? false);
    }

    /**
     * Whether the operation covers the class, as each declared class covers its subclasses.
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
     * @return array<string, mixed> The registry entry
     */
    public function toArray(): array
    {
        return $this->config;
    }
}
