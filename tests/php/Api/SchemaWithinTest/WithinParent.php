<?php

namespace SilverStripe\Admin\Tests\Api\SchemaWithinTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;

/**
 * @method HasManyList<WithinNote> Notes()
 */
class WithinParent extends DataObject implements TestOnly
{
    private static string $table_name = 'WithinParent';

    private static array $db = [
        'Title' => 'Varchar',
        'Subtitle' => 'Varchar',
    ];

    private static array $has_many = [
        'Notes' => WithinNote::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TabSet::create(
            'Root',
            Tab::create(
                'Main',
                TextField::create('Title'),
                WithinCompositeField::create(TextField::create('Subtitle'))->setName('SubtitleGroup')
            )
        ));
    }
}
