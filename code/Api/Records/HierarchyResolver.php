<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * The rules of a hierarchy resource: the classes allowed below a parent or at the root, the new record, the children
 * flag and the ancestors chain.
 */
class HierarchyResolver
{
    use Injectable;

    /**
     * The classes that the member may create below the parent, or at the root when there is no parent.
     *
     * @return string[]
     */
    public function listTypes(ServedClass $entry, Member $member, ?DataObject $parent): array
    {
        if ($parent && !$parent->canAddChildren($member)) {
            return [];
        }
        return array_values(array_filter(
            $this->listAllowedClasses($entry, $parent),
            fn (string $className) => $className::singleton()->canCreate($member, $this->createContext($parent))
        ));
    }

    /**
     * An unsaved record of the class, below the parent or at the root.
     *
     * @throws ApiException 403 when the member may not create there, 422 for a class that is missing, not served or not allowed
     */
    public function createNewRecord(ServedClass $entry, Member $member, ?DataObject $parent, ?string $class): DataObject
    {
        $this->checkMayAddChildren($parent, $member);
        if ($class === null || $class === '' || !$entry->isServedClassName($class)) {
            throw new ApiException(
                422,
                'class_not_served',
                _t(__CLASS__ . '.CLASS_NOT_SERVED', 'The class must be named, and served by this resource.'),
                'ClassName'
            );
        }
        if (!in_array($class, $this->listAllowedClasses($entry, $parent), true)) {
            throw new ApiException(
                422,
                'class_not_allowed',
                _t(__CLASS__ . '.CLASS_NOT_ALLOWED', 'The class cannot be created here.'),
                'ClassName'
            );
        }
        $this->checkMayCreate($class, $parent, $member);
        /** @var class-string<DataObject> $class */
        $record = $class::create();
        // The defaults a CMS 6 controller gave a new record, such as the title of a new page
        $record->extend('populateApiDefaults');
        if ($parent) {
            $record->setField($entry->getGroupField(), (string) $parent->ID);
        }
        return $record;
    }

    /**
     * The check of a create below the parent, or at the root when there is no parent. A move to there makes it too.
     *
     * @throws ApiException 403
     */
    public function checkMayCreate(string $class, ?DataObject $parent, Member $member): void
    {
        $this->checkMayAddChildren($parent, $member);
        if (!$class::singleton()->canCreate($member, $this->createContext($parent))) {
            throw $this->createForbidden();
        }
    }

    /**
     * @param array<string, mixed> $data The body of a create
     * @throws ApiException 422 when the body holds the group field, because the URL names the parent
     */
    public function checkNoGroupField(ServedClass $entry, array $data): void
    {
        $field = $entry->getGroupField();
        if ($field !== null && array_key_exists($field, $data)) {
            throw new ApiException(
                422,
                'field_not_writable',
                _t(__CLASS__ . '.GROUP_FIELD', 'The "{key}" field is set by the address of the parent.', ['key' => $field]),
                $field
            );
        }
    }

    /**
     * @param array<string, mixed> $data The body of a PATCH
     * @throws ApiException 422 when the body holds the sort key or the group field, which only a move changes
     */
    public function checkNoPositionKey(ServedClass $entry, array $data): void
    {
        foreach ([$entry->getExplicitSort(), $entry->getGroupField()] as $key) {
            if ($key !== null && array_key_exists($key, $data)) {
                throw new ApiException(
                    422,
                    'field_not_writable',
                    _t(__CLASS__ . '.POSITION_KEY', 'The "{key}" field changes only through a move.', ['key' => $key]),
                    $key
                );
            }
        }
    }

    /**
     * The IDs among $ids that have a child, whether or not the user may view it.
     *
     * @param array<int|string> $ids
     * @return int[]
     */
    public function findParentIDsWithChildren(ServedClass $entry, array $ids): array
    {
        $baseClass = $entry->getClassName()::singleton()->getHierarchyBaseClass();
        $query = DataObject::singleton($baseClass)->stageChildren(true, true)
            ->filter('ParentID', $ids)
            ->dataQuery()
            ->query();
        $query->setOrderBy(null);
        $query->setSelect(['"ParentID"']);
        $query->setGroupBy(['"ParentID"']);
        return array_map('intval', $query->execute()->column());
    }

    /**
     * The viewable ancestors from the root down, as {ID, Title}.
     *
     * @return array<int, array{ID: int, Title: string}>
     */
    public function findAncestors(DataObject $record, Member $member, bool $isSelfIncluded): array
    {
        $chain = [];
        foreach (array_reverse($record->getAncestors($isSelfIncluded)->toArray()) as $ancestor) {
            if ($ancestor->canView($member)) {
                $chain[] = ['ID' => (int) $ancestor->ID, 'Title' => (string) $ancestor->getTitle()];
            }
        }
        return $chain;
    }

    /**
     * The served classes that may be created below the parent, or at the root when `can_be_root` is not false.
     *
     * @return string[]
     */
    private function listAllowedClasses(ServedClass $entry, ?DataObject $parent): array
    {
        $classes = $entry->getCreatableClassNames();
        if ($parent) {
            $allowed = $parent->allowedChildren();
            return array_values(array_filter($classes, fn (string $className) => in_array($className, $allowed, true)));
        }
        return array_values(array_filter($classes, fn (string $className) => $className::config()->get('can_be_root')));
    }

    private function checkMayAddChildren(?DataObject $parent, Member $member): void
    {
        if ($parent && !$parent->canAddChildren($member)) {
            throw $this->createForbidden();
        }
    }

    /**
     * @return array<string, DataObject>
     */
    private function createContext(?DataObject $parent): array
    {
        return $parent ? ['Parent' => $parent] : [];
    }

    private function createForbidden(): ApiException
    {
        return new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_CREATE', 'You cannot create this record here.'));
    }
}
