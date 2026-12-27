<?php

namespace SilverStripe\Admin\Tests\Api\SchemaWithinTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;

/**
 * @method WithinParent Parent()
 */
class WithinNote extends DataObject implements TestOnly
{
    private static string $table_name = 'WithinNote';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Parent' => WithinParent::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TabSet::create('Root', Tab::create('Main', TextField::create('Title'))));
    }
}
