<?php

namespace SilverStripe\Admin\Api;

use LogicException;
use SilverStripe\Core\Injector\Injectable;

/**
 * Reads the sub_resources and resource_handlers lists of ApiController (lists, not maps, so a clash is detectable).
 */
class ModuleRouteRegistry
{
    use Injectable;

    private const RESERVED_NAMES = ['schema', 'children', 'new', 'types', 'archive'];

    private const ROLES = ['list', 'item'];

    /**
     * @return array<string, array{list?: string, item?: string}> Handler class names by sub-resource name
     */
    public function getSubResources(): array
    {
        $subResources = [];
        foreach (ApiController::config()->get('sub_resources') as $entry) {
            $name = $entry['name'];
            foreach (ModuleRouteRegistry::ROLES as $role) {
                $class = $entry[$role] ?? null;
                if (!$class) {
                    continue;
                }
                if (in_array($name, ModuleRouteRegistry::RESERVED_NAMES, true)) {
                    throw new LogicException("Sub-resource name $name of $class is a reserved route word");
                }
                if (isset($subResources[$name][$role])) {
                    throw new LogicException("Sub-resource $name has two $role handlers, {$subResources[$name][$role]} and $class");
                }
                $subResources[$name][$role] = $class;
            }
        }
        return $subResources;
    }

    /**
     * @return string|null The handler class name for the address
     */
    public function findResourceHandler(string $module, string $name): ?string
    {
        $handlers = [];
        foreach (ApiController::config()->get('resource_handlers') as $entry) {
            $address = $entry['module'] . '/' . $entry['name'];
            if (isset($handlers[$address])) {
                throw new LogicException("Resource handlers {$handlers[$address]} and {$entry['handler']} both use the address $address");
            }
            $served = ResourceRegistry::singleton()->findByAddress($entry['module'], $entry['name']);
            if ($served) {
                throw new LogicException("Resource handler {$entry['handler']} uses the address $address of served class {$served->getClassName()}");
            }
            $handlers[$address] = $entry['handler'];
        }
        return $handlers["$module/$name"] ?? null;
    }
}
