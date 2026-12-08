<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Config\Configurable;
use LogicException;
use SilverStripe\Core\Injector\Injectable;

/**
 * Reads the actions list. An entry has name, classes, can (the can*() method run on the record), handler and an
 * optional collection flag (false when absent) for an action that works on the resource and not on a record. A collection
 * entry may also name a served_flag: it then covers only the served-class entries that set that key to true.
 */
class ActionRegistry
{
    use Injectable;
    use Configurable;

    private static array $actions = [];

    /**
     * @return array[] Every entry of that name, whichever classes it covers
     */
    public function findByName(string $name): array
    {
        return array_values(array_filter(static::config()->get('actions'), fn (array $action) => $action['name'] === $name));
    }

    /**
     * @return bool Whether an entry of that name works on one record
     */
    public function hasRecordAction(string $name): bool
    {
        return (bool) array_filter($this->findByName($name), fn (array $action) => !($action['collection'] ?? false));
    }

    /**
     * @return array|null The collection entry of that name that covers the resource
     */
    public function findCollection(string $name, ServedClass $served): ?array
    {
        foreach ($this->listCollection($served) as $action) {
            if ($action['name'] === $name) {
                return $action;
            }
        }
        return null;
    }

    /**
     * @return string[]
     */
    public function getCollectionNames(ServedClass $served): array
    {
        return array_column($this->listCollection($served), 'name');
    }

    /**
     * @return array[]
     */
    private function listCollection(ServedClass $served): array
    {
        $found = [];
        foreach (static::config()->get('actions') as $action) {
            if (!($action['collection'] ?? false) || (isset($action['served_flag']) && !$served->hasFlag($action['served_flag']))) {
                continue;
            }
            if (!is_a($action['handler'], CollectionActionHandler::class, true)) {
                throw new LogicException("Handler {$action['handler']} of action {$action['name']} is not a CollectionActionHandler");
            }
            foreach ($action['classes'] as $covered) {
                if (is_a($served->getClassName(), $covered, true)) {
                    $found[] = $action;
                    break;
                }
            }
        }
        return $found;
    }
}
