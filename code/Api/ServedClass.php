<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\AdminRootController;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use ReflectionClass;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HiddenClass;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

/**
 * One served-class entry: a class and its subclasses served at /admin/api/<module>/<resource>.
 */
class ServedClass
{
    use Injectable;

    public function __construct(private array $config, private string $module, private string $resourceName)
    {
    }

    public function getModule(): string
    {
        return $this->module;
    }

    public function getResourceName(): string
    {
        return $this->resourceName;
    }

    public function getAddress(): string
    {
        return $this->module . '/' . $this->resourceName;
    }

    public function getClassName(): string
    {
        return $this->config['class'];
    }

    public function isServedClassName(string $className): bool
    {
        if (!is_a($className, $this->getClassName(), true)) {
            return false;
        }
        foreach ($this->config['exclude'] ?? [] as $excluded) {
            if (is_a($className, $excluded, true)) {
                return false;
            }
        }
        return true;
    }

    /**
     * The served classes after the updateAllowedSubClasses() hook of the listed class, less hidden and abstract classes.
     *
     * @return string[]
     */
    public function getCreatableClasses(): array
    {
        $classes = array_values(array_filter(
            ClassInfo::subclassesFor($this->getClassName()),
            fn (string $className) => $this->isServedClassName($className)
        ));
        $singleton = $this->getClassName()::singleton();
        if ($singleton->hasMethod('updateAllowedSubClasses')) {
            $singleton->updateAllowedSubClasses($classes);
        }
        return array_values(array_filter(
            $classes,
            fn (string $className) => !(new ReflectionClass($className))->isAbstract() && !is_a($className, HiddenClass::class, true)
        ));
    }

    /**
     * Fixed column values that every record of the entry has, so a record without them is left out of lists and is a 404
     *
     * @return array<string, scalar>
     */
    public function getFilter(): array
    {
        return $this->config['filter'] ?? [];
    }

    /**
     * Whether the entry sets a boolean key such as importable, which a served_flag action asks for
     */
    public function hasFlag(string $key): bool
    {
        return (bool) ($this->config[$key] ?? false);
    }

    public function isContextOnly(): bool
    {
        return (bool) ($this->config['context_only'] ?? false);
    }

    public function isSingleton(): bool
    {
        return (bool) ($this->config['singleton'] ?? false);
    }

    /**
     * The one record of a singleton, from the static method that the entry names in record_method.
     */
    public function getSingletonRecord(): DataObject
    {
        return $this->getClassName()::{$this->config['record_method']}();
    }

    public function isHierarchy(): bool
    {
        return (bool) ($this->config['hierarchy'] ?? false);
    }

    public function getGroupField(): string
    {
        return $this->config['group'] ?? 'ParentID';
    }

    public function getSortField(): string
    {
        return $this->config['sort'] ?? 'ID';
    }

    /**
     * The sort field of a many_many join, from the relations config of the entry. A column of the join, not of the child.
     */
    public function getRelationSort(string $relation): string
    {
        return $this->config['relations'][$relation]['sort'] ?? '';
    }

    /**
     * The sort key the entry declares, null when it has none. getSortField() falls back to ID, which is not a column a user reorders.
     */
    public function getExplicitSort(): ?string
    {
        return $this->config['sort'] ?? null;
    }

    /**
     * A key of the relation config of the entry, such as link_existing or remove, or the default when it is not set.
     */
    public function getRelationConfig(string $relation, string $key, mixed $default): mixed
    {
        return $this->config['relations'][$relation][$key] ?? $default;
    }

    /**
     * @return array{int, int}|null The width and height of the list item thumbnail
     */
    public function getThumbnailSize(): ?array
    {
        return $this->config['thumbnail'] ?? null;
    }

    public function getVariants(): array
    {
        return $this->config['variants'] ?? [];
    }

    public function getVariant(string $variant): ?array
    {
        return $this->config['variants'][$variant] ?? null;
    }

    /**
     * The section permission code is checked before any can*() because SiteTree::canView() does not read it.
     */
    public function hasPermission(Member $member): bool
    {
        $code = $this->config['permission'] ?? '';
        return $code === '' || Permission::checkMember($member, $code);
    }

    public function canViewCollection(Member $member): bool
    {
        return $this->hasPermission($member) && $this->getClassName()::singleton()->canView($member);
    }

    /**
     * A singleton has one address with no ID.
     */
    public function getRecordLink(DataObject $record): string
    {
        return $this->getLink($this->isSingleton() ? '' : (string) $record->ID);
    }

    public function getLink(string $suffix = ''): string
    {
        return Controller::join_links(
            Director::baseURL(),
            AdminRootController::get_admin_route(),
            'api',
            $this->module,
            $this->resourceName,
            $suffix
        );
    }
}
