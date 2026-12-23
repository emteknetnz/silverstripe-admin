<?php

namespace SilverStripe\Admin\Tests\Api\OwnerSourceTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;

/**
 * @method OwnerSourceOwner Owner()
 */
class OwnerSourcePart extends DataObject implements TestOnly
{
    private static string $table_name = 'OwnerSourcePart';

    private static array $db = [
        'Title' => 'Varchar',
        'Allows' => 'Boolean',
    ];

    private static array $has_one = [
        'Owner' => OwnerSourceOwner::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'));
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return (bool) $this->Allows;
    }

    public function canDelete($member = null)
    {
        return (bool) $this->Allows;
    }

    public function canCreate($member = null, $context = [])
    {
        return true;
    }

    public function canStamp($member = null)
    {
        return (bool) $this->Allows;
    }
}
