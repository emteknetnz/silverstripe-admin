<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\RequestHandler;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\PolymorphicHasManyList;

/**
 * Turns the relation segment of a record route into a has_many or many_many of the parent and the served entry of its child class.
 */
class RelationResolver
{
    use Injectable;

    /**
     * @return array{string, ServedClass} The relation name and the child's entry
     * @throws ApiException 404 unless the segment names a has_many or many_many whose child class is served
     */
    public function resolve(ApiContext $context, string $segment): array
    {
        $parentClass = get_class($context->getRecord());
        if (!in_array($segment, ModuleRouteRegistry::RESERVED_NAMES, true)) {
            foreach (['has_many', 'many_many'] as $type) {
                foreach (array_keys((array) Config::inst()->get($parentClass, $type)) as $name) {
                    if ($this->createSegment($name) !== $segment) {
                        continue;
                    }
                    $childClass = $type === 'has_many'
                        ? DataObject::getSchema()->hasManyComponent($parentClass, $name)
                        : DataObject::getSchema()->manyManyComponent($parentClass, $name)['childClass'];
                    foreach (ResourceRegistry::singleton()->getServedClasses() as $entry) {
                        if (!$entry->isContextOnly() && $entry->isServedClassName($childClass)) {
                            return [$name, $entry];
                        }
                    }
                }
            }
        }
        throw RecordResolver::singleton()->createNotFound();
    }

    /**
     * The parent's own form is the authority: the relation must be a field of it, and a write needs edit rights.
     *
     * @throws ApiException 403
     */
    public function assertOffered(ApiContext $context, string $name, ServedClass $childEntry, RequestHandler $controller, bool $isWrite): void
    {
        if (!$childEntry->hasPermission($context->getMember()) || ($isWrite && !$context->canEdit())) {
            throw new ApiException(403, 'forbidden', 'You cannot change this relation.');
        }
        [, $names] = ServedFormFactory::singleton()->createFormWithFieldNames($context, $controller);
        if (!in_array($name, $names, true)) {
            throw new ApiException(403, 'forbidden', 'The form of this record does not offer this relation.');
        }
    }

    /**
     * Always the parent's own list, so a PolymorphicHasManyList carries the ParentClass filter. The relation method answers a has_many and a many_many alike.
     */
    public function getList(ApiContext $context, string $name): DataList
    {
        return $context->getRecord()->$name();
    }

    /**
     * A child of the served class that the user can view. With $isLinked it comes from the parent's list, else from the whole class.
     * One message for every miss, so IDs cannot be scanned.
     *
     * @throws ApiException 404
     */
    public function findChild(ApiContext $context, string $name, ServedClass $childEntry, string $childID, bool $isLinked): DataObject
    {
        $child = null;
        if (preg_match('/^[1-9][0-9]{0,18}$/', $childID)) {
            $child = $isLinked ? $this->getList($context, $name)->byID($childID) : DataObject::get($childEntry->getClassName())->byID($childID);
        }
        if (!$child || !$childEntry->isServedClassName($child->ClassName) || !$child->canView($context->getMember())) {
            throw RecordResolver::singleton()->createNotFound();
        }
        return $child;
    }

    /**
     * The served classes a child may have: those the entry creates, narrowed by the parent's getApiRelationChildTypes().
     * An extension method answers null for a relation it does not restrict.
     *
     * @return string[]
     */
    public function getCreatableClasses(ApiContext $context, string $name, ServedClass $childEntry): array
    {
        $classes = $childEntry->getCreatableClasses();
        $parent = $context->getRecord();
        $allowed = $parent->hasMethod('getApiRelationChildTypes') ? $parent->getApiRelationChildTypes($name, $context->getMember()) : null;
        if ($allowed === null) {
            return $classes;
        }
        return array_values(array_filter($classes, fn (string $className) => in_array($className, $allowed, true)));
    }

    /**
     * @return array<array{className: string, title: string}>
     */
    public function listChildTypes(ApiContext $context, string $name, ServedClass $childEntry): array
    {
        $items = [];
        foreach ($this->getCreatableClasses($context, $name, $childEntry) as $className) {
            if ($className::singleton()->canCreate($context->getMember(), ['Parent' => $context->getRecord()])) {
                $items[] = ['className' => $className, 'title' => $className::singleton()->i18n_singular_name()];
            }
        }
        return $items;
    }

    /**
     * The context of a child that does not exist yet, with its foreign keys set from the parent's list.
     * HasManyList::add() is not used because it writes the row before the row's own form has validated the body.
     *
     * @throws ApiException 422 class_not_served or class_not_allowed, 403
     */
    public function createChildContext(ApiContext $context, string $name, ServedClass $childEntry, mixed $className): ApiContext
    {
        $className ??= $childEntry->getClassName();
        if (!is_string($className) || !class_exists($className) || !$childEntry->isServedClassName($className)) {
            throw new ApiException(422, 'class_not_served', 'The class is not served by this relation.');
        }
        if (!in_array(ClassInfo::class_name($className), $this->getCreatableClasses($context, $name, $childEntry), true)) {
            throw new ApiException(422, 'class_not_allowed', 'The class cannot be created in this relation.');
        }
        $child = $className::create();
        if (!$child->canCreate($context->getMember(), ['Parent' => $context->getRecord()])) {
            throw new ApiException(403, 'forbidden', 'You cannot create this record.');
        }
        $list = $this->getList($context, $name);
        $child->{$list->getForeignKey()} = $list->getForeignID();
        if ($list instanceof PolymorphicHasManyList) {
            $child->{$list->getForeignClassKey()} = $list->getForeignClass();
            if ($list->getForeignRelation()) {
                $child->{$list->getForeignRelationKey()} = $list->getForeignRelation();
            }
        }
        return ApiContext::create($context->getMember(), $childEntry, $child, '', false, $context->getRecord());
    }

    public function createSegment(string $name): string
    {
        return strtolower(preg_replace('/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/', '-', $name));
    }
}
