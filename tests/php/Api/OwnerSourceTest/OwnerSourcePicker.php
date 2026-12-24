<?php

namespace SilverStripe\Admin\Tests\Api\OwnerSourceTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\DropdownField;
use SilverStripe\Forms\FieldList;
use SilverStripe\ORM\DataObject;

/**
 * @method OwnerSourcePart Part()
 */
class OwnerSourcePicker extends DataObject implements TestOnly
{
    private static string $table_name = 'OwnerSourcePicker';

    private static array $has_one = [
        'Part' => OwnerSourcePart::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(DropdownField::create('PartID', 'Part', OwnerSourcePart::get()->map()));
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return true;
    }

    public function canDelete($member = null)
    {
        return true;
    }

    public function canCreate($member = null, $context = [])
    {
        return true;
    }
}
