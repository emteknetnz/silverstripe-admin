<?php

namespace SilverStripe\Admin;

use LogicException;
use SilverStripe\Control\Director;
use SilverStripe\Core\Extension;
use SilverStripe\ORM\DataObject;

/**
 * Gives a DataObject that is edited from a relation of another record the CMS edit link of that record, its owner.
 *
 * Set the cms_edit_owner config to the has_one relation that points at the owner, or to a {@link LeftAndMain} class:
 * private static string cms_edit_owner = 'Parent';
 *
 * The owner must have a getCMSEditLinkForManagedDataObject() method, which this extension gives a DataObject.
 *
 * @template T of LeftAndMain|DataObject
 * @extends Extension<T&static>
 */
class CMSEditLinkExtension extends Extension
{
    private static string $cms_edit_owner = '';

    /**
     * Get the ModelAdmin, LeftAndMain, or DataObject which owns this object for CMS editing purposes.
     *
     * @return DataObject|LeftAndMain|null
     */
    public function getCMSEditOwner()
    {
        $ownerType = $this->owner->config()->get('cms_edit_owner');
        if (is_subclass_of($ownerType, LeftAndMain::class)) {
            return $ownerType::singleton();
        }
        return $this->owner->getComponent($ownerType);
    }

    /**
     * Get the edit link of this record, the screen whose relation grid opens the object.
     *
     * @throws LogicException if no has_many of this record holds the object
     */
    public function getCMSEditLinkForManagedDataObject(DataObject $obj, string $reciprocalRelation): string
    {
        if (!$this->hasManyHolds($obj, $reciprocalRelation)) {
            throw new LogicException('Could not produce an edit link for the passed object.');
        }
        return (string) $this->owner->getCMSEditLink();
    }

    /**
     * Provide a link to edit this DataObject in the CMS if there isn't one already.
     * @throws LogicException if a link cannot be established
     * e.g. if the object is not in a has_many relation of its owner.
     */
    protected function updateCMSEditLink(?string &$link): void
    {
        // Don't update the link if it has already been established.
        if ($link) {
            return;
        }

        /** @var DataObject|LeftAndMain|null $owner */
        $owner = $this->owner->getCMSEditOwner();
        if (!$owner || !$owner->exists()) {
            return;
        }

        if (!$owner->hasMethod('getCMSEditLinkForManagedDataObject')) {
            throw new LogicException('The cms_edit_owner must implement getCMSEditLinkForManagedDataObject()');
        }

        if ($owner instanceof DataObject) {
            $relativeLink = $owner->getCMSEditLinkForManagedDataObject($this->owner, $this->owner->config()->get('cms_edit_owner'));
        } else {
            $relativeLink = $owner->getCMSEditLinkForManagedDataObject($this->owner);
        }
        // An owner with no link gives "", which absoluteURL() would turn into the site root
        if ($relativeLink) {
            $link = Director::absoluteURL($relativeLink);
        }
    }

    private function hasManyHolds(DataObject $obj, string $reciprocalRelation): bool
    {
        foreach ($this->owner->hasMany(false) as $class) {
            // Dot notation names the has_one that points back
            [$class, $remoteField] = array_pad(explode('.', $class), 2, null);
            if (is_a($obj, $class) && ($remoteField === null || $remoteField === $reciprocalRelation)) {
                return true;
            }
        }
        return false;
    }
}
