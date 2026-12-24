<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use LogicException;
use ReflectionMethod;
use SilverStripe\Admin\Api\Relations\RelationResolver;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Manifest\ClassLoader;
use SilverStripe\ORM\DataObject;

/**
 * Reads the served_classes list (a list, not a map, so a clash is detectable), then adds a generic entry for each
 * managed model of a ModelAdmin that MenuBuilder.served_model_admins lists and no served_classes entry serves.
 */
class ResourceRegistry
{
    use Injectable;
    use Configurable;

    /**
     * Never served by any entry, and no config changes it. Some of these classes are from modules that may not be installed.
     */
    public const DENIED_CLASSES = [
        'SilverStripe\Security\MemberPassword',
        'SilverStripe\Security\LoginAttempt',
        'SilverStripe\Security\RememberLoginHash',
        'SilverStripe\SessionManager\Models\LoginSession',
        'SilverStripe\MFA\Model\RegisteredMethod',
        'SilverStripe\Admin\Api\ApiToken',
    ];

    /**
     * Names that a segment keeps for its own routes, by segment.
     */
    public const RESERVED_NAMES = [
        'admin' => ['menu', 'forms'],
        'framework' => ['sudo-mode', 'tokens'],
    ];

    /**
     * The format of a module segment, a resource name and a sub-resource name
     */
    public const NAME_FORMAT = '/^[a-z0-9]+(-[a-z0-9]+)*$/';

    private static array $served_classes = [];

    /**
     * The entries built from $cachedConfig, so a caller that asks twice gets the same objects
     *
     * @var array<string, ServedClass>
     */
    private array $cachedEntries = [];

    private ?array $cachedConfig = null;

    public static function isDeniedClassName(string $className): bool
    {
        foreach (ResourceRegistry::DENIED_CLASSES as $denied) {
            if (is_a($className, $denied, true)) {
                return true;
            }
        }
        return false;
    }

    /**
     * @throws LogicException When the name is not lower case words joined by single hyphens
     */
    public static function checkNameFormat(string $name, string $kind, string $owner): void
    {
        if (!preg_match(ResourceRegistry::NAME_FORMAT, $name)) {
            throw new LogicException("The $kind \"$name\" of $owner must be lower case letters and digits, joined by single hyphens");
        }
    }

    /**
     * @return array<string, ServedClass> The entries by address
     * @throws LogicException When the list has a clash
     */
    public function getServedClasses(): array
    {
        $served = static::config()->get('served_classes');
        $config = [$served, MenuBuilder::config()->get('served_model_admins')];
        if ($this->cachedConfig !== $config) {
            $this->cachedEntries = $this->createEntries(array_merge($served, $this->createGenericConfigs($served)));
            $this->cachedConfig = $config;
        }
        return $this->cachedEntries;
    }

    /**
     * The served_classes entry of each managed model of a listed ModelAdmin that no entry lists. The permission source is the
     * class itself, with every code that the admin requires, any one of which passes.
     *
     * @return array<int, array{class: string, permission?: string[]}>
     */
    private function createGenericConfigs(array $served): array
    {
        $listed = array_column($served, 'class');
        $configs = [];
        foreach (MenuBuilder::config()->get('served_model_admins') as $adminClass) {
            $codes = array_values(array_filter(
                (array) $adminClass::getRequiredPermissions(),
                fn ($code) => (string) $code !== ''
            ));
            // Jig sabotage switch, removed before the pull requests (see Sabotage)
            if (Sabotage::isOn('generic-admin-first-code-only')) {
                $codes = array_slice($codes, 0, 1);
            }
            foreach (singleton($adminClass)->getManagedModels() as $spec) {
                $className = (string) $spec['dataClass'];
                if (in_array($className, $listed, true)) {
                    continue;
                }
                $listed[] = $className;
                $configs[] = $codes === [] ? ['class' => $className] : ['class' => $className, 'permission' => $codes];
            }
        }
        return $configs;
    }

    /**
     * @return array<string, ServedClass>
     */
    private function createEntries(array $served): array
    {
        $entries = [];
        $segmentModules = [];
        foreach ($served as $config) {
            $className = $config['class'];
            if (ResourceRegistry::isDeniedClassName($className)) {
                throw new LogicException("Served class $className is a denied class or extends one, so no entry may serve it");
            }
            $ownerModule = $this->findOwnerModuleName($className);
            $entry = ServedClass::create(
                $config,
                $config['module'] ?? $this->createModuleSegment($ownerModule),
                $config['name'] ?? $this->createNameForClass($className)
            );
            ResourceRegistry::checkNameFormat($entry->getModule(), 'module segment', $className);
            ResourceRegistry::checkNameFormat($entry->getResourceName(), 'resource name', $className);
            if ($entry->isHierarchy() && $entry->getGroupField() === null) {
                throw new LogicException("Served class $className is a hierarchy, so its entry needs a group field");
            }
            $address = $entry->getAddress();
            if (in_array($entry->getResourceName(), ResourceRegistry::RESERVED_NAMES[$entry->getModule()] ?? [], true)) {
                throw new LogicException("Served class $className uses the name {$entry->getResourceName()}, which is reserved in the segment {$entry->getModule()}");
            }
            if (isset($entries[$address])) {
                throw new LogicException("Served classes {$entries[$address]->getClassName()} and $className both use the address $address");
            }
            if (isset($segmentModules[$entry->getModule()]) && $segmentModules[$entry->getModule()] !== $ownerModule) {
                throw new LogicException("Modules {$segmentModules[$entry->getModule()]} and $ownerModule both declare the segment {$entry->getModule()}, at $address");
            }
            foreach ($entries as $other) {
                $otherClass = $other->getClassName();
                $isClash = (is_a($className, $otherClass, true) && $other->isServedClassName($className))
                    || (is_a($otherClass, $className, true) && $entry->isServedClassName($otherClass));
                if ($isClash) {
                    throw new LogicException("Classes $otherClass and $className are both listed, and one entry also serves the other class. Add an exclude to the entry of the parent class");
                }
            }
            $segmentModules[$entry->getModule()] = $ownerModule;
            $entries[$address] = $entry;
        }
        foreach ($entries as $entry) {
            $this->checkOwnCanMethods($entry);
        }
        foreach ($entries as $entry) {
            RelationResolver::singleton()->checkSegmentsDistinct($entry, $entries);
        }
        return $entries;
    }

    /**
     * A served class states its own view, edit and delete rules. canCreate is left out: its default fails closed.
     *
     * @throws LogicException When the entry class or a creatable class inherits one of the methods from DataObject
     */
    private function checkOwnCanMethods(ServedClass $entry): void
    {
        if ($entry->getOwnerRelation() !== '') {
            return;
        }
        $classes = array_unique([$entry->getClassName(), ...$entry->getCreatableClassNames()]);
        foreach ($classes as $className) {
            foreach (['canView', 'canEdit', 'canDelete'] as $method) {
                if ((new ReflectionMethod($className, $method))->getDeclaringClass()->getName() === DataObject::class) {
                    throw new LogicException("Served class $className inherits $method from DataObject, so it must declare its own $method");
                }
            }
        }
    }

    public function findByAddress(string $module, string $name): ?ServedClass
    {
        return $this->getServedClasses()["$module/$name"] ?? null;
    }

    /**
     * The entry that serves the class. The clash check leaves at most one, so the nearest listed ancestor is the only one.
     */
    public function findForClass(string $className): ?ServedClass
    {
        foreach ($this->getServedClasses() as $entry) {
            if ($entry->isServedClassName($className)) {
                return $entry;
            }
        }
        return null;
    }

    private function findOwnerModuleName(string $className): string
    {
        $module = ClassLoader::inst()->getManifest()->getOwnerModule($className);
        return $module ? $module->getName() : 'app';
    }

    private function createModuleSegment(string $ownerModuleName): string
    {
        return preg_replace('/^silverstripe-/', '', basename($ownerModuleName));
    }

    private function createNameForClass(string $className): string
    {
        $hyphenated = strtolower(preg_replace(
            '/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/',
            '-',
            ClassInfo::shortName($className)
        ));
        return preg_match('/[^aeiou]y$/', $hyphenated) ? substr($hyphenated, 0, -1) . 'ies' : $hyphenated . 's';
    }
}
