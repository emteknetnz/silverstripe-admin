<?php

namespace SilverStripe\Admin\Tests\Api\OwnerSourceTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;

/**
 * @method HasManyList<OwnerSourcePart> Parts()
 */
class OwnerSourceOwner extends DataObject implements TestOnly
{
    private static string $table_name = 'OwnerSourceOwner';

    private static array $db = [
        'Title' => 'Varchar',
        'IsOpen' => 'Boolean',
    ];

    private static array $has_many = [
        'Parts' => OwnerSourcePart::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'), GridField::create('Parts', 'Parts', $this->Parts()));
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return (bool) $this->IsOpen;
    }

    public function canDelete($member = null)
    {
        return (bool) $this->IsOpen;
    }

    public function canCreate($member = null, $context = [])
    {
        return true;
    }
}
