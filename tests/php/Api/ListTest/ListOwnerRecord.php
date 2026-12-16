<?php

namespace SilverStripe\Admin\Tests\Api\ListTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\DropdownField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Versioned\Versioned;

/**
 * @mixin Versioned
 */
class ListOwnerRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ListOwnerRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $summary_fields = [
        'Title',
    ];

    private static array $has_one = [
        'Part' => ListPart::class,
    ];

    private static array $owns = [
        'Part',
    ];

    private static array $extensions = [
        Versioned::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            DropdownField::create('PartID', 'Part', ListPart::get()->map())
        );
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
}
