<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * The user, entry, record and stage of one request. An operation takes the context and cannot run without it.
 */
class ApiContext
{
    use Injectable;

    /** @var string[]|null */
    private ?array $lockedFieldNames = null;

    public function __construct(
        private Member $member,
        private ServedClass $entry,
        private DataObject $record,
        private bool $isLive,
        private string $variant = '',
        private bool $isReadOnlyListIgnored = false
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

    public function isLive(): bool
    {
        return $this->isLive;
    }

    /**
     * The name of the form variant that the request named, '' for the content form
     */
    public function getVariant(): string
    {
        return $this->variant;
    }

    /**
     * Whether the form of the variant is built without the read_only list of the variant, as an operation that names the
     * variant checks its declared fields
     */
    public function isReadOnlyListIgnored(): bool
    {
        return $this->isReadOnlyListIgnored;
    }

    /**
     * Names of the writable form fields that the read_only list of the variant locked in the last build of the form.
     * Null when no form was built for this context
     *
     * @return string[]|null
     */
    public function getLockedFieldNames(): ?array
    {
        return $this->lockedFieldNames;
    }

    /**
     * @param string[] $names
     */
    public function setLockedFieldNames(array $names): static
    {
        $this->lockedFieldNames = $names;
        return $this;
    }

    public function canEdit(): bool
    {
        return !$this->isLive && $this->entry->getPermissionSource($this->record)?->canEdit($this->member) === true;
    }

    public function canDelete(): bool
    {
        if ($this->isLive || !$this->entry->isDeletable()) {
            return false;
        }
        // An owner source decides delete by its canEdit()
        $own = $this->record;
        $source = $this->entry->getPermissionSource($own);
        return $source === $own ? $own->canDelete($this->member) : $source?->canEdit($this->member) === true;
    }
}
