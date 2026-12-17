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
use SilverStripe\Forms\FormField;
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
     * @var array<string, array{component?: ?string, exact?: bool, extensions?: array<string, ?string>, slots?: array<string, array<string, ?string>>}>|null
     */
    private ?array $entries = null;

    /**
     * @param bool|null $checkFiles Whether a missing file throws. Null checks, except while the temporary test database is in use
     */
    public function __construct(?bool $checkFiles = null)
    {
        $this->checkFiles = $checkFiles;
    }

    public function resolveField(FormField $field): ?string
    {
        $hasSchemaComponent = $field->getSchemaComponent() !== null;
        foreach ($this->classChain($field::class) as $class) {
            $entry = $this->getEntries()[$class] ?? [];
            $isOwn = $class === $field::class;
            if (!isset($entry['component']) || (!$isOwn && ($hasSchemaComponent || ($entry['exact'] ?? false)))) {
                continue;
            }
            return $this->urlFor($entry['component']);
        }
        return null;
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
