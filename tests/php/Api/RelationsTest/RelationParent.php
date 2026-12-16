<?php

namespace SilverStripe\Admin\Tests\Api\RelationsTest;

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
 * @method HasManyList<RelationNote> Notes()
 * @method HasManyList<RelationVersionedNote> VersionedNotes()
 * @method ManyManyList<RelationTag> Tags()
 * @method ManyManyThroughList<RelationTag> Memberships()
 * @method ManyManyList<RelationTag> Others()
 * @method ManyManyList<RelationTag> Archive()
 */
class RelationParent extends DataObject implements TestOnly
{
    private static string $table_name = 'RelationParent';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Featured' => RelationTag::class,
    ];

    private static array $has_many = [
        'Notes' => RelationNote::class,
        'VersionedNotes' => RelationVersionedNote::class,
    ];

    private static array $many_many = [
        'Tags' => RelationTag::class,
        'Memberships' => [
            'through' => RelationMembership::class,
            'from' => 'Parent',
            'to' => 'Tag',
        ],
        'Others' => RelationTag::class,
        'Archive' => RelationTag::class,
    ];

    private static array $many_many_extraFields = [
        'Tags' => ['Sort' => 'Int', 'Weight' => 'Int', 'Label' => 'Varchar'],
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            GridField::create('Notes', 'Notes', $this->Notes()),
            GridField::create('VersionedNotes', 'Versioned notes', $this->VersionedNotes()),
            GridField::create('Tags', 'Tags', $this->Tags()),
            GridField::create('Memberships', 'Memberships', $this->Memberships()),
            GridField::create('Archive', 'Archive', $this->Archive())
        );
    }

    public function getExtraFields(): FieldList
    {
        return FieldList::create(GridField::create('Others', 'Others', $this->Others()));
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
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'ADMIN');
    }
}
