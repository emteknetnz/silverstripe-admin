<?php

declare(strict_types=1);

namespace SilverStripe\Admin;

use LogicException;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Manifest\ModuleResourceLoader;
use SilverStripe\Forms\CompositeField;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\Connect\TempDatabase;

/**
 * Resolves the ES module files that render a PHP class, extend a record or fill a slot, from the YAML config under
 * this class. The entries are checked on first use.
 */
class ComponentRegistry
{
    use Injectable;

    private const DECLARED_SLOTS = 'declared_slots';

    private ?bool $checkFiles;

    /**
     * @var array<string, array{component?: ?string, exact?: bool, extensions?: array<string, ?string>, within?: array<string, ?string>, relations?: array<string, string>, slots?: array<string, array<string, ?string>>}>|null
     */
    private ?array $entries = null;

    /**
     * @param bool|null $checkFiles Whether a missing file throws. Null checks, except while the temporary test database is in use
     */
    public function __construct(?bool $checkFiles = null)
    {
        $this->checkFiles = $checkFiles;
    }

    /**
     * @param DataObject|null $record The record of the form being built, the last level of the `within` walk
     */
    public function resolveField(FormField $field, ?DataObject $record = null): ?string
    {
        $registryClass = $field->getRegistryClass();
        $hasSchemaComponent = $field->getSchemaComponent() !== null;
        $chain = $this->classChain($registryClass);
        foreach ($this->listLevels($field, $record) as $level) {
            foreach ($chain as $class) {
                $entry = $this->getEntries()[$class] ?? [];
                if ($class !== $registryClass && ($hasSchemaComponent || ($entry['exact'] ?? false))) {
                    continue;
                }
                $file = $this->findWithin($entry['within'] ?? [], $level);
                if ($file !== null) {
                    return $this->urlFor($file);
                }
            }
        }
        foreach ($chain as $class) {
            $entry = $this->getEntries()[$class] ?? [];
            $isOwn = $class === $registryClass;
            if (!isset($entry['component']) || (!$isOwn && ($hasSchemaComponent || ($entry['exact'] ?? false)))) {
                continue;
            }
            return $this->urlFor($entry['component']);
        }
        return null;
    }

    /**
     * @return object[] The parent fields nearest first, without tabs, then the record
     */
    private function listLevels(FormField $field, ?DataObject $record): array
    {
        $levels = [];
        $parent = $field->getContainerFieldList()?->getContainerField();
        while ($parent) {
            if (!$parent instanceof Tab && !$parent instanceof TabSet) {
                $levels[] = $parent;
            }
            $parent = $parent->getContainerFieldList()?->getContainerField();
        }
        return $record ? array_merge($levels, [$record]) : $levels;
    }

    /**
     * @param array<string, ?string> $within
     */
    private function findWithin(array $within, object $level): ?string
    {
        $file = null;
        $depth = -1;
        foreach ($within as $key => $candidate) {
            if ($candidate === null || !$level instanceof $key || count(ClassInfo::ancestry($key)) <= $depth) {
                continue;
            }
            $file = $candidate;
            $depth = count(ClassInfo::ancestry($key));
        }
        return $file;
    }

    public function resolveClass(string $class): ?string
    {
        foreach ($this->classChain($class) as $ancestor) {
            $entry = $this->getEntries()[$ancestor] ?? [];
            if (!isset($entry['component']) || ($ancestor !== $class && ($entry['exact'] ?? false))) {
                continue;
            }
            return $this->urlFor($entry['component']);
        }
        return null;
    }

    /**
     * @return array<string, string> The component URL of each class whose own entry has one
     */
    public function getComponentUrls(): array
    {
        $urls = [];
        foreach ($this->getEntries() as $class => $entry) {
            if (isset($entry['component'])) {
                $urls[$class] = $this->urlFor($entry['component']);
            }
        }
        return $urls;
    }

    /**
     * @return string|null The URL of the editor file for a relation of a record class, from the nearest class in its chain
     */
    public function resolveRelation(string $class, string $relation): ?string
    {
        foreach ($this->classChain($class) as $ancestor) {
            $file = $this->getEntries()[$ancestor]['relations'][$relation] ?? null;
            if ($file !== null) {
                return $this->urlFor($file);
            }
        }
        return null;
    }

    /**
     * @return string[]
     */
    public function resolveExtensions(string $class): array
    {
        return $this->mergeFiles(array_map(
            fn (string $ancestor) => $this->getEntries()[$ancestor]['extensions'] ?? [],
            array_reverse($this->classChain($class))
        ));
    }

    /**
     * @return array<string, string[]>
     */
    public function resolveSlots(string $class): array
    {
        $chain = array_reverse($this->classChain($class));
        $slots = [];
        foreach ($this->declaredSlots($class) as $name) {
            $slots[$name] = $this->mergeFiles(array_map(
                fn (string $ancestor) => $this->getEntries()[$ancestor]['slots'][$name] ?? [],
                $chain
            ));
        }
        return $slots;
    }

    /**
     * Each list is the files of one class in the chain, topmost class first. A key that any list sets to null is
     * absent, and a key set again keeps its first position.
     *
     * @param array<int, array<string, ?string>> $lists
     * @return string[]
     */
    private function mergeFiles(array $lists): array
    {
        $files = [];
        $removed = [];
        foreach ($lists as $list) {
            foreach ($list as $key => $file) {
                if ($file === null) {
                    $removed[$key] = true;
                } else {
                    $files[$key] = $file;
                }
            }
        }
        return array_values(array_map(
            fn (string $file) => $this->urlFor($file),
            array_diff_key($files, $removed)
        ));
    }

    /**
     * @return string[] The class and its ancestors, nearest first
     */
    private function classChain(string $class): array
    {
        return array_reverse(array_values(ClassInfo::ancestry($class)));
    }

    /**
     * @return string[]
     */
    private function declaredSlots(string $class): array
    {
        $declared = $this->getDeclaredSlots();
        $names = [];
        foreach (array_reverse($this->classChain($class)) as $ancestor) {
            $names = array_merge($names, $declared[$ancestor] ?? []);
        }
        return array_values(array_unique($names));
    }

    /**
     * @return array<string, string[]>
     */
    private function getDeclaredSlots(): array
    {
        $declared = [];
        foreach (Config::inst()->get(ComponentRegistry::class)[ComponentRegistry::DECLARED_SLOTS] ?? [] as $class => $names) {
            $declared[ClassInfo::class_name($class)] = $names;
        }
        return $declared;
    }

    private function shouldCheckFiles(): bool
    {
        return $this->checkFiles ?? !TempDatabase::create()->isUsed();
    }

    private function urlFor(string $file): string
    {
        if ($this->shouldCheckFiles()) {
            return ImportMapBuilder::create()->urlFor($file);
        }
        try {
            return ImportMapBuilder::create()->urlFor($file);
        } catch (LogicException) {
            $resource = str_contains($file, ':') ? ModuleResourceLoader::singleton()->resolveResource($file)->getRelativePath() : $file;
            return Controller::join_links(Director::baseURL(), '_resources', $resource);
        }
    }

    /**
     * @return array<string, array>
     */
    private function getEntries(): array
    {
        if ($this->entries === null) {
            $this->entries = $this->loadEntries();
        }
        return $this->entries;
    }

    /**
     * @return array<string, array>
     */
    private function loadEntries(): array
    {
        $entries = [];
        foreach (Config::inst()->get(ComponentRegistry::class) as $key => $entry) {
            if ($key === ComponentRegistry::DECLARED_SLOTS) {
                continue;
            }
            if (!class_exists($key)) {
                throw new LogicException("The component registry key $key is not a class");
            }
            $entries[ClassInfo::class_name($key)] = $entry ?? [];
        }
        foreach ($entries as $class => $entry) {
            $this->checkEntry($class, $entry);
        }
        return $entries;
    }

    /**
     * @param array<string, mixed> $entry
     */
    private function checkEntry(string $class, array $entry): void
    {
        $files = isset($entry['component']) ? [$entry['component']] : [];
        $files = array_merge($files, array_filter($entry['extensions'] ?? []));
        foreach ($entry['within'] ?? [] as $key => $file) {
            if (!class_exists($key)) {
                throw new LogicException("The within key $key of $class is not a class");
            }
            if (in_array(ClassInfo::class_name($key), [Tab::class, TabSet::class, CompositeField::class, FormField::class], true)) {
                throw new LogicException("The within key $key of $class is too general to name a parent");
            }
            if ($file !== null) {
                $files[] = $file;
            }
        }
        foreach ($entry['relations'] ?? [] as $relation => $file) {
            if (!is_a($class, DataObject::class, true)) {
                throw new LogicException("The relations entry $relation of $class is not on a DataObject class");
            }
            $schema = DataObject::getSchema();
            if ($schema->hasManyComponent($class, $relation) === null && $schema->manyManyComponent($class, $relation) === null) {
                throw new LogicException("The relations entry $relation of $class is not a has_many or many_many of the class");
            }
            $files[] = $file;
        }
        $declared = $this->declaredSlots($class);
        foreach ($entry['slots'] ?? [] as $slot => $slotFiles) {
            if (!in_array($slot, $declared, true)) {
                throw new LogicException("The slot $slot is not declared by $class or its ancestors");
            }
            $files = array_merge($files, array_filter($slotFiles));
        }
        if ($this->shouldCheckFiles()) {
            foreach ($files as $file) {
                ImportMapBuilder::create()->urlFor($file);
            }
        }
    }
}
