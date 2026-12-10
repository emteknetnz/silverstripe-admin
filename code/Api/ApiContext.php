<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * The user, entry, record and variant of one request. An operation takes the context and cannot run without it.
 */
class ApiContext
{
    use Injectable;

    public function __construct(
        private Member $member,
        private ServedClass $entry,
        private DataObject $record,
        private string $variant,
        private bool $isLive,
        private ?DataObject $parent = null
    ) {
    }

    /**
     * The record whose relation a new child is created in, or null for a record that is not a relation child
     */
    public function getParent(): ?DataObject
    {
        return $this->parent;
    }

    public function getMember(): Member
    {
        return $this->member;
    }

    public function getEntry(): ServedClass
    {
        return $this->entry;
    }

    public function getRecord(): DataObject
    {
        return $this->record;
    }

    public function getVariant(): string
    {
        return $this->variant;
    }

    public function isLive(): bool
    {
        return $this->isLive;
    }

    public function canEdit(): bool
    {
        if ($this->isLive) {
            return false;
        }
        if ($this->record->exists()) {
            return $this->record->canEdit($this->member);
        }
        // A record that does not exist yet is held to canCreate(), because canEdit() of a blank record asks for ADMIN.
        // A relation child is asked with its parent, as every other canCreate() call of the API asks it.
        return $this->record->canCreate($this->member, $this->parent ? ['Parent' => $this->parent] : []);
    }

    public function canDelete(): bool
    {
        return !$this->isLive && $this->record->canDelete($this->member);
    }
}
