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
        private bool $isLive
    ) {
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
        // A record that does not exist yet is held to canCreate(), because canEdit() of a blank record asks for ADMIN
        return $this->record->exists() ? $this->record->canEdit($this->member) : $this->record->canCreate($this->member);
    }

    public function canDelete(): bool
    {
        return !$this->isLive && $this->record->canDelete($this->member);
    }
}
