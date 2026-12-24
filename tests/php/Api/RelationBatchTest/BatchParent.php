<?php

namespace SilverStripe\Admin\Tests\Api\RelationBatchTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\ORM\ManyManyThroughList;
use SilverStripe\Security\Permission;

/**
 * @method HasManyList<BatchNote> Notes()
 * @method HasManyList<BatchPlainNote> PlainNotes()
 * @method ManyManyList<BatchTag> Tags()
 * @method ManyManyThroughList<BatchTag> Memberships()
 */
class BatchParent extends DataObject implements TestOnly
{
    private static string $table_name = 'BatchParent';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_many = [
        'Notes' => BatchNote::class,
        'PlainNotes' => BatchPlainNote::class,
    ];

    private static array $many_many = [
        'Tags' => BatchTag::class,
        'Memberships' => [
            'through' => BatchMembership::class,
            'from' => 'Parent',
            'to' => 'Tag',
        ],
    ];

    private static array $many_many_extraFields = [
        'Tags' => ['Sort' => 'Int', 'Weight' => 'Int', 'Label' => 'Varchar'],
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            GridField::create('Notes', 'Notes', $this->Notes()),
            GridField::create('PlainNotes', 'Plain notes', $this->PlainNotes()),
            GridField::create('Tags', 'Tags', $this->Tags()),
            GridField::create('Memberships', 'Memberships', $this->Memberships())
        );
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
