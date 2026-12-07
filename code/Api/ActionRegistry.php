<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Config\Configurable;
use LogicException;
use SilverStripe\Core\Injector\Injectable;

/**
 * Reads the actions list. An entry has name, classes, can (the can*() method run on the record), handler and an
 * optional collection flag (false when absent) for an action that works on the resource and not on a record.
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
     * @return array|null The collection entry of that name that covers the class
     */
    public function findCollection(string $name, string $className): ?array
    {
        foreach ($this->listCollection($className) as $action) {
            if ($action['name'] === $name) {
                return $action;
            }
        }
        return null;
    }

    /**
     * @return string[]
     */
    public function getCollectionNames(string $className): array
    {
        return array_column($this->listCollection($className), 'name');
    }

    /**
     * @return array[]
     */
    private function listCollection(string $className): array
    {
        $found = [];
        foreach (static::config()->get('actions') as $action) {
            if (!($action['collection'] ?? false)) {
                continue;
            }
            if (!is_a($action['handler'], CollectionActionHandler::class, true)) {
                throw new LogicException("Handler {$action['handler']} of action {$action['name']} is not a CollectionActionHandler");
            }
            foreach ($action['classes'] as $covered) {
                if (is_a($className, $covered, true)) {
                    $found[] = $action;
                    break;
                }
            }
        }
        return $found;
    }
}
