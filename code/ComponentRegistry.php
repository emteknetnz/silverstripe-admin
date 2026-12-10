<?php

namespace SilverStripe\Admin;

use LogicException;
use SilverStripe\Admin\Api\ImportMapBuilder;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\FormField;
use SilverStripe\ORM\DataObject;

/**
 * Resolves the ES module file that renders a PHP class (a form field, an admin section) from YAML config keyed by
 * class. The config keys sit directly under this class: class => {component?, exact?, within?, extensions?, slots?, relations?}
 */
class ComponentRegistry
{
    use Injectable;

    /**
     * @var array<string, array{key: string, url: ?string, exact: bool, within: array<string, string>, extensions: array<string, ?string>, slots: array<string, array<string, ?string>>, relations: array<string, string>}>|null By class name
     */
    private ?array $entries = null;

    /**
     * @return string|null The URL of the file that renders the field
     */
    public function resolveField(FormField $field, ?DataObject $record): ?string
    {
        $entries = $this->getEntries();
        $hasOwnComponent = $field->getSchemaComponent() !== null;
        $candidates = [];
        foreach ($this->createClassChain(get_class($field)) as $depth => $class) {
            $entry = $entries[$class] ?? null;
            if (!$entry) {
                continue;
            }
            if ($depth > 0 && ($entry['exact'] || $hasOwnComponent)) {
                continue;
            }
            $candidates[$depth] = $entry;
        }
        $levels = array_merge($this->listParentFields($field), $record ? [$record] : []);
        foreach ($levels as $level) {
            $url = $this->findWithin($candidates, $level);
            if ($url) {
                return $url;
            }
        }
        foreach ($candidates as $entry) {
            if ($entry['url']) {
                return $entry['url'];
            }
        }
        return null;
    }

    /**
     * @return string|null The URL of the file that renders the class, from its own entry or the nearest parent's
     */
    public function resolveClass(string $class): ?string
    {
        $entries = $this->getEntries();
        foreach ($this->createClassChain($class) as $depth => $name) {
            $entry = $entries[$name] ?? null;
            if (!$entry || !$entry['url'] || ($depth > 0 && $entry['exact'])) {
                continue;
            }
            return $entry['url'];
        }
        return null;
    }

    /**
     * @return array<int, string> The extension URLs for a record class, from DataObject down to the class in config
     * order, without any key that a class in the chain sets to null
     */
    public function resolveExtensions(string $class): array
    {
        $entries = $this->getEntries();
        $urls = [];
        $removed = [];
        foreach (array_reverse($this->createClassChain($class)) as $name) {
            if (!is_a($name, DataObject::class, true)) {
                continue;
            }
            foreach ($entries[$name]['extensions'] ?? [] as $key => $url) {
                if ($url === null) {
                    $removed[$key] = true;
                } else {
                    $urls[$key] = $url;
                }
            }
        }
        return array_values(array_diff_key($urls, $removed));
    }

    /**
     * @return array<string, array<int, string>> Slot name => URLs, for every slot name declared on the class or an
     * ancestor. Entries follow the rules of resolveExtensions(), each slot on its own
     */
    public function resolveSlots(string $class): array
    {
        $entries = $this->getEntries();
        $declared = $this->getDeclaredSlots();
        $urls = [];
        $removed = [];
        foreach (array_reverse($this->createClassChain($class)) as $name) {
            if (!is_a($name, DataObject::class, true)) {
                continue;
            }
            foreach ($declared[$name] ?? [] as $slot) {
                $urls[$slot] ??= [];
                $removed[$slot] ??= [];
            }
            foreach ($entries[$name]['slots'] ?? [] as $slot => $slotEntries) {
                foreach ($slotEntries as $key => $url) {
                    if ($url === null) {
                        $removed[$slot][$key] = true;
                    } else {
                        $urls[$slot][$key] = $url;
                    }
                }
            }
        }
        $slots = [];
        foreach ($urls as $slot => $slotUrls) {
            $slots[$slot] = array_values(array_diff_key($slotUrls, $removed[$slot]));
        }
        return $slots;
    }

    /**
     * @return string|null The URL of the file that edits the relation in place of the grid, from the nearest class in
     * the chain that registers one
     */
    public function resolveRelation(string $class, string $relation): ?string
    {
        $entries = $this->getEntries();
        foreach ($this->createClassChain($class) as $name) {
            if (isset($entries[$name]['relations'][$relation])) {
                return $entries[$name]['relations'][$relation];
            }
        }
        return null;
    }

    /**
     * @return array<string, string> The URL of each configured class that has a component, by class name as written
     */
    public function getBootRegistry(): array
    {
        $registry = [];
        foreach ($this->getEntries() as $entry) {
            if ($entry['url']) {
                $registry[$entry['key']] = $entry['url'];
            }
        }
        return $registry;
    }

    /**
     * @param array<int, array> $candidates Applicable entries by depth in the field's class chain
     */
    private function findWithin(array $candidates, object $level): ?string
    {
        $bestDepth = null;
        $bestKey = null;
        $bestUrl = null;
        foreach ($candidates as $depth => $entry) {
            foreach ($entry['within'] as $key => $url) {
                if (!is_a($level, $key)) {
                    continue;
                }
                if ($bestKey === null || $depth < $bestDepth || ($depth === $bestDepth && is_subclass_of($key, $bestKey))) {
                    [$bestDepth, $bestKey, $bestUrl] = [$depth, $key, $url];
                }
            }
        }
        return $bestUrl;
    }

    /**
     * @return array<int, FormField> The fields that hold the field, nearest first
     */
    private function listParentFields(FormField $field): array
    {
        $parents = [];
        $parent = $field->getContainerFieldList()?->getContainerField();
        while ($parent) {
            $parents[] = $parent;
            $parent = $parent->getContainerFieldList()?->getContainerField();
        }
        return $parents;
    }

    /**
     * @return array<int, string> The class then its parents, nearest first
     */
    private function createClassChain(string $class): array
    {
        $class = ClassInfo::class_name($class);
        return array_values(array_merge([$class], class_parents($class)));
    }

    /**
     * @return array<string, array<int, string>> Slot names by class name as written in config
     */
    private function getDeclaredSlots(): array
    {
        $declared = [];
        foreach (Config::inst()->get(ComponentRegistry::class, 'declared_slots') ?? [] as $class => $slots) {
            $declared[ClassInfo::class_name($class)] = $slots;
        }
        return $declared;
    }

    /**
     * The first call checks every entry and throws a LogicException that names the key or the file.
     */
    private function getEntries(): array
    {
        if ($this->entries !== null) {
            return $this->entries;
        }
        $builder = ImportMapBuilder::singleton();
        $entries = [];
        $declared = $this->getDeclaredSlots();
        foreach (Config::inst()->get(ComponentRegistry::class) ?? [] as $key => $entry) {
            if ($key === 'declared_slots') {
                continue;
            }
            if (!is_string($key) || !class_exists($key)) {
                throw new LogicException("The component registry key $key is not a class");
            }
            $within = [];
            foreach ($entry['within'] ?? [] as $withinKey => $file) {
                if (!class_exists($withinKey)) {
                    throw new LogicException("The component registry key $key has a within key $withinKey that is not a class");
                }
                $within[ClassInfo::class_name($withinKey)] = $builder->urlFor($file);
            }
            $extensions = [];
            foreach ($entry['extensions'] ?? [] as $extensionKey => $file) {
                $extensions[$extensionKey] = $file === null ? null : $builder->urlFor($file);
            }
            $slots = [];
            foreach ($entry['slots'] ?? [] as $slot => $slotEntries) {
                $isDeclared = false;
                foreach ($this->createClassChain($key) as $name) {
                    $isDeclared = $isDeclared || in_array($slot, $declared[$name] ?? [], true);
                }
                if (!$isDeclared) {
                    throw new LogicException("The component registry key $key has a slot $slot that no class in its chain declares");
                }
                foreach ($slotEntries ?? [] as $slotKey => $file) {
                    $slots[$slot][$slotKey] = $file === null ? null : $builder->urlFor($file);
                }
            }
            $relations = [];
            foreach ($entry['relations'] ?? [] as $relation => $file) {
                $relations[$relation] = $builder->urlFor($file);
            }
            if ($relations && !is_a($key, DataObject::class, true)) {
                $names = implode(', ', array_keys($relations));
                throw new LogicException("The component registry key $key has relations ($names) but is not a DataObject");
            }
            foreach (array_keys($relations) as $relation) {
                $schema = DataObject::getSchema();
                if (!$schema->hasManyComponent($key, $relation) && !$schema->manyManyComponent($key, $relation)) {
                    throw new LogicException("The component registry key $key has a relation $relation that is not a has_many or many_many of it");
                }
            }
            $entries[ClassInfo::class_name($key)] = [
                'key' => $key,
                'url' => isset($entry['component']) ? $builder->urlFor($entry['component']) : null,
                'exact' => !empty($entry['exact']),
                'within' => $within,
                'extensions' => $extensions,
                'slots' => $slots,
                'relations' => $relations,
            ];
        }
        $this->entries = $entries;
        return $entries;
    }
}
