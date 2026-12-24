<?php

namespace SilverStripe\Admin\Tests\Contract\ShellFixturesTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;

/**
 * @property string $Title
 */
class FieldsLayoutRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ShellFixturesTest_FieldsLayoutRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    public function getCMSFields()
    {
        return FieldList::create(TabSet::create(
            'Root',
            Tab::create('Main', TextField::create('Title'), FieldsLayoutField::create('Area'))
        ));
    }

    public function canView($member = null)
    {
        return parent::canView($member);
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
