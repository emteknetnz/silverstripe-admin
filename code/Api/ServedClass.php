<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use LogicException;
use ReflectionClass;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\Api\Records\ListFilter;
use SilverStripe\Admin\Api\Records\RecordLister;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\FormFactory;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HiddenClass;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

/**
 * One served-class entry: a class and its subclasses, served at /admin/api/<module>/<resource>.
 */
class ServedClass
{
    use Injectable;

    /**
     * @param array{
     *     class: class-string<DataObject>,
     *     exclude?: string[],
     *     permission?: string|string[],
     *     owner?: string,
     *     context_only?: bool,
     *     deletable?: bool,
     *     singleton?: bool,
     *     record_method?: string,
     *     list_fields?: string[],
     *     sort?: string,
     *     group?: string,
     *     hierarchy?: bool,
     *     relations?: array<string, array{sort?: string, link_existing?: bool, remove?: string, editable_columns?: string[]}>,
     *     variants?: array<string, array{method?: string, factory?: class-string, factories?: array<class-string, class-string>, read_only?: string[]}>,
     *     uploader?: class-string<UploadHandler>,
     *     filters?: array<string, class-string<ListFilter>>,
     *     first_class?: class-string<DataObject>
     * } $config
     */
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
        if (!is_a($className, $this->getClassName(), true) || ResourceRegistry::isDeniedClassName($className)) {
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
     * The section permission codes, any one of which passes. Empty when the entry has none.
     *
     * @return string[]
     */
    public function getPermissionCodes(): array
    {
        return array_values(array_filter((array) ($this->config['permission'] ?? []), fn (string $code) => $code !== ''));
    }

    public function hasPermission(Member $member): bool
    {
        $codes = $this->getPermissionCodes();
        return $codes === [] || Permission::checkMember($member, $codes);
    }

    /**
     * Whether the member passes the section code and may view the class. A singleton class has no collection.
     */
    public function canViewCollection(Member $member): bool
    {
        return $this->hasPermission($member) && $this->getClassName()::singleton()->canView($member);
    }

    public function canCreate(Member $member): bool
    {
        // A record with an owner source is created below its owner, through the owner's relation
        return $this->getOwnerRelation() === ''
            && $this->hasPermission($member)
            && $this->getClassName()::singleton()->canCreate($member);
    }

    /**
     * The served classes after the updateAllowedSubClasses() hook of the listed class, less hidden and abstract ones.
     *
     * @return string[]
     */
    public function getCreatableClassNames(): array
    {
        $classes = array_values(array_filter(
            ClassInfo::subclassesFor($this->getClassName()),
            fn (string $class) => $this->isServedClassName($class)
                && !is_a($class, HiddenClass::class, true)
                && !(new ReflectionClass($class))->isAbstract()
        ));
        DataObject::singleton($this->getClassName())->invokeWithExtensions('updateAllowedSubClasses', $classes);
        return array_values($classes);
    }

    /**
     * The has_one that holds the permission source of a record, '' when the class is its own source.
     */
    public function getOwnerRelation(): string
    {
        return $this->config['owner'] ?? '';
    }

    /**
     * The record that answers the permission checks of a record: its owner when the entry has an owner source, else the record.
     * Null when the owner relation names no record.
     */
    public function getPermissionSource(DataObject $record): ?DataObject
    {
        if ($this->getOwnerRelation() === '' || !$record->exists()) {
            return $record;
        }
        $owner = $record->getComponent($this->getOwnerRelation());
        return $owner->exists() ? $owner : null;
    }

    public function isContextOnly(): bool
    {
        return (bool) ($this->config['context_only'] ?? false);
    }

    /**
     * Whether a client may delete the records of the entry. An operation that asks canDelete() does not depend on it.
     */
    public function isDeletable(): bool
    {
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        if (Sabotage::isOn('page-delete-allowed')) {
            return true;
        }
        return (bool) ($this->config['deletable'] ?? true);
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

    /**
     * @return string[]
     */
    public function getListFields(): array
    {
        return $this->config['list_fields'] ?? array_keys($this->getClassName()::singleton()->summaryFields());
    }

    /**
     * The columns of a list of the entry: its list keys, each with its label and whether the list can sort by it
     *
     * @return array<int, array{name: string, title: string, sortable: bool}>
     */
    public function createColumns(): array
    {
        $singleton = $this->getClassName()::singleton();
        $labels = $singleton->summaryFields();
        $lister = RecordLister::singleton();
        $columns = [];
        foreach ($this->getListFields() as $name) {
            $columns[] = [
                'name' => $name,
                'title' => (string) ($labels[$name] ?? $singleton->fieldLabel($name)),
                'sortable' => $lister->isSortable($this->getClassName(), $name),
            ];
        }
        return $columns;
    }

    /**
     * The sort field of a many_many join, from the relation config of the entry. A column of the join, not of the child.
     */
    public function getRelationSort(string $relation): string
    {
        return $this->config['relations'][$relation]['sort'] ?? '';
    }

    /**
     * The sort key the entry declares, null when it has none, because the ID order a list falls back to is not a column a user reorders.
     */
    public function getExplicitSort(): ?string
    {
        return $this->config['sort'] ?? null;
    }

    /**
     * The field that groups the siblings of a position, null when the entry has none.
     */
    public function getGroupField(): ?string
    {
        return $this->config['group'] ?? null;
    }

    /**
     * Whether the resource is a hierarchy, with the children, types and create routes of one. It needs a group field.
     */
    public function isHierarchy(): bool
    {
        return (bool) ($this->config['hierarchy'] ?? false);
    }

    /**
     * Whether the entry lets a relation link an existing record, or the default when it does not say.
     */
    public function canRelationLinkExisting(string $relation, bool $default): bool
    {
        return $this->config['relations'][$relation]['link_existing'] ?? $default;
    }

    /**
     * How the entry removes a record from a relation, such as unlink or delete, or the default when it does not say.
     */
    public function getRelationRemove(string $relation, string $default): string
    {
        return $this->config['relations'][$relation]['remove'] ?? $default;
    }

    /**
     * The keys of the columns a user edits in the rows of a relation grid, from the relation config of the entry
     *
     * @return string[]
     */
    public function getEditableColumns(string $relation): array
    {
        return $this->config['relations'][$relation]['editable_columns'] ?? [];
    }

    /**
     * @return array<string, array{method?: string, factory?: class-string, factories?: array<class-string, class-string>, read_only?: string[]}>
     */
    public function getVariants(): array
    {
        return $this->config['variants'] ?? [];
    }

    /**
     * A variant names a model method that builds its fields, or a form factory that builds its form, or a factory by class.
     *
     * @return array{method?: string, factory?: class-string, factories?: array<class-string, class-string>, read_only?: string[]}|null
     */
    public function getVariant(string $name): ?array
    {
        return $this->config['variants'][$name] ?? null;
    }

    /**
     * The form factory of a variant for a record class, the key of factories nearest to the class winning. Null when the variant names no factory.
     *
     * @return class-string<FormFactory>|null
     * @throws LogicException When factories has no key for the class or a parent of it
     */
    public function findFactoryClass(string $variant, string $className): ?string
    {
        $config = $this->getVariant($variant);
        if (!isset($config['factories'])) {
            return $config['factory'] ?? null;
        }
        for ($class = $className; $class; $class = get_parent_class($class)) {
            if (isset($config['factories'][$class])) {
                return $config['factories'][$class];
            }
        }
        throw new LogicException("The variant \"$variant\" of {$this->getClassName()} has no form factory for $className");
    }

    /**
     * @throws LogicException When a variant does not name exactly one usable source of its form
     */
    public function checkVariants(): void
    {
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        if (Sabotage::isOn('variant-check-skipped')) {
            return;
        }
        foreach ($this->getVariants() as $name => $variant) {
            $prefix = "The variant \"$name\" of {$this->getClassName()}";
            if (count(array_intersect_key($variant, array_flip(['method', 'factory', 'factories']))) !== 1) {
                throw new LogicException("$prefix must have exactly one of method, factory and factories");
            }
            if (isset($variant['method'])) {
                continue;
            }
            $factories = $variant['factories'] ?? [$this->getClassName() => $variant['factory']];
            if ($factories === []) {
                throw new LogicException("$prefix has an empty factories");
            }
            foreach ($factories as $className => $factory) {
                if (!is_a($className, $this->getClassName(), true)) {
                    throw new LogicException("$prefix has a factory for $className, which is not of the class of the entry");
                }
                if (!is_a($factory, FormFactory::class, true)) {
                    throw new LogicException("$prefix names $factory, which is not a form factory");
                }
            }
        }
    }

    /**
     * The class that takes an upload for this resource ("POST" with a body that is not JSON), null when the entry has none.
     *
     * @return class-string<UploadHandler>|null
     */
    public function getUploaderClass(): ?string
    {
        return $this->config['uploader'] ?? null;
    }

    /**
     * The filters of the list beside its database fields, by the name that "filter[<name>]" gives.
     *
     * @return array<string, class-string<ListFilter>>
     */
    public function getFilters(): array
    {
        return $this->config['filters'] ?? [];
    }

    /**
     * The class whose records lead the list of the resource, null when the entry has none.
     *
     * @return class-string<DataObject>|null
     */
    public function getFirstClass(): ?string
    {
        return $this->config['first_class'] ?? null;
    }

    /**
     * @throws LogicException When a filter or the first_class of the entry cannot work
     */
    public function checkListKeys(): void
    {
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        if (Sabotage::isOn('list-keys-check-skipped')) {
            return;
        }
        $className = $this->getClassName();
        $fields = DataObject::getSchema()->databaseFields($className);
        foreach ($this->getFilters() as $name => $filter) {
            if (isset($fields[$name])) {
                throw new LogicException("The filter \"$name\" of $className has the name of a database field");
            }
            if (!is_a($filter, ListFilter::class, true)) {
                throw new LogicException("The filter \"$name\" of $className names $filter, which is not a ListFilter");
            }
        }
        $firstClass = $this->getFirstClass();
        if ($firstClass !== null && !is_a($firstClass, $className, true)) {
            throw new LogicException("The first_class $firstClass is not $className or a subclass of it");
        }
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
