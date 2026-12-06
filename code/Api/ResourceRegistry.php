<?php

namespace SilverStripe\Admin\Api;

use LogicException;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Manifest\ClassLoader;

/**
 * Reads the served_classes list (a list, not a map, so a clash is detectable).
 */
class ResourceRegistry
{
    use Injectable;
    use Configurable;

    private static array $served_classes = [];

    /**
     * @return ServedClass[]
     */
    public function getServedClasses(): array
    {
        $entries = [];
        $classes = [];
        foreach (static::config()->get('served_classes') as $config) {
            $className = $config['class'];
            $entry = ServedClass::create(
                $config,
                $config['module'] ?? $this->createModuleSegment($className),
                $config['name'] ?? $this->createNameForClass($className)
            );
            $address = $entry->getAddress();
            if (isset($entries[$address])) {
                throw new LogicException("Served classes {$entries[$address]->getClassName()} and $className both use the address $address");
            }
            foreach ($classes as $served) {
                if (is_a($className, $served, true) || is_a($served, $className, true)) {
                    throw new LogicException("Class $className is reachable through two served-class entries, one for $served");
                }
            }
            $entries[$address] = $entry;
            $classes[] = $className;
        }
        return $entries;
    }

    public function findByAddress(string $module, string $resource): ?ServedClass
    {
        return $this->getServedClasses()["$module/$resource"] ?? null;
    }

    private function createModuleSegment(string $className): string
    {
        $module = ClassLoader::inst()->getManifest()->getOwnerModule($className);
        $name = $module ? $module->getName() : 'app';
        $segment = basename($name);
        return preg_replace('/^silverstripe-/', '', $segment);
    }

    private function createNameForClass(string $className): string
    {
        $short = ClassInfo::shortName($className);
        $hyphenated = strtolower(preg_replace('/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/', '-', $short));
        return preg_match('/[^aeiou]y$/', $hyphenated) ? substr($hyphenated, 0, -1) . 'ies' : $hyphenated . 's';
    }
}
