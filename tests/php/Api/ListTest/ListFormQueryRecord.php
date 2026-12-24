<?php

namespace SilverStripe\Admin\Tests\Api\ListTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\DropdownField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;

class ListFormQueryRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ListFormQueryRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $summary_fields = [
        'Title',
    ];

    public function getCMSFields()
    {
        return FieldList::create([
            TextField::create('Title'),
            DropdownField::create('Part', 'Part', ListPart::get()->map()->toArray()),
        ]);
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return parent::canEdit($member);
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
