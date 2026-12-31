<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use LogicException;
use SilverStripe\Core\Injector\Injectable;

/**
 * Reads the sub_resources and resource_handlers lists of ApiController (lists, not maps, so a clash is detectable).
 */
class ModuleRouteRegistry
{
    use Injectable;

    public const ROUTE_WORDS = ['schema', 'children', 'new', 'types', 'archive'];

    private const ROLES = ['list', 'item', 'upload'];

    /**
     * @return array<string, array{list?: string, item?: string, upload?: string}> Handler class names by sub-resource name
     * @throws LogicException When the list has a clash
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
                ResourceRegistry::checkNameFormat($name, 'sub-resource name', $class);
                if (in_array($name, ModuleRouteRegistry::ROUTE_WORDS, true)) {
                    throw new LogicException("Sub-resource name $name of $class is a route word, so it cannot follow a record");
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
     * @return array<string, string> Handler class names by "<module>/<name>"
     * @throws LogicException When the list has a clash
     */
    public function getResourceHandlers(): array
    {
        $handlers = [];
        $served = ResourceRegistry::singleton()->getServedClasses();
        foreach (ApiController::config()->get('resource_handlers') as $entry) {
            $address = $entry['module'] . '/' . $entry['name'];
            $class = $entry['handler'];
            ResourceRegistry::checkNameFormat($entry['module'], 'module segment', $class);
            ResourceRegistry::checkNameFormat($entry['name'], 'resource name', $class);
            if (in_array($entry['name'], ResourceRegistry::RESERVED_NAMES[$entry['module']] ?? [], true)) {
                throw new LogicException("Resource handler $class uses the address $address, whose name is reserved in the segment {$entry['module']}");
            }
            if (isset($handlers[$address])) {
                throw new LogicException("Resource handlers {$handlers[$address]} and $class both use the address $address");
            }
            if (isset($served[$address])) {
                throw new LogicException("Resource handler $class uses the address $address of served class {$served[$address]->getClassName()}");
            }
            $handlers[$address] = $class;
        }
        return $handlers;
    }

    public function findResourceHandler(string $module, string $name): ?string
    {
        return $this->getResourceHandlers()["$module/$name"] ?? null;
    }
}
