<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use ReflectionClass;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\Api\Records\RecordLister;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Injector\Injectable;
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
     *     variants?: array<string, array{method?: string, factory?: class-string, read_only?: string[]}>,
     *     uploader?: class-string<UploadHandler>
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
     * @return array<string, array{method?: string, factory?: class-string, read_only?: string[]}>
     */
    public function getVariants(): array
    {
        return $this->config['variants'] ?? [];
    }

    /**
     * A variant names a model method that builds its fields, or a form factory that builds its form.
     *
     * @return array{method?: string, factory?: class-string, read_only?: string[]}|null
     */
    public function getVariant(string $name): ?array
    {
        return $this->config['variants'][$name] ?? null;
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
