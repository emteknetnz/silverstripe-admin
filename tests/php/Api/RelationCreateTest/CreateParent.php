<?php

namespace SilverStripe\Admin\Tests\Api\RelationCreateTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

/**
 * @method HasManyList<CreateItem> Items()
 * @method HasManyList<CreateNote> Notes()
 * @method ManyManyList<CreateTag> Tags()
 */
class CreateParent extends DataObject implements TestOnly
{
    private static string $table_name = 'CreateParent';

    private static array $db = [
        'Title' => 'Varchar',
        'AllowChildren' => 'Boolean',
    ];

    private static array $has_many = [
        'Items' => CreateItem::class,
        'Notes' => CreateNote::class,
    ];

    private static array $many_many = [
        'Tags' => CreateTag::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            GridField::create('Items', 'Items', $this->Items()),
            GridField::create('Notes', 'Notes', $this->Notes()),
            GridField::create('Tags', 'Tags', $this->Tags())
        );
    }

    public function getApiRelationChildTypes(string $relation, Member $member): ?array
    {
        return $relation === 'Items' && $this->Title === 'Restricted' ? [CreateItem::class] : null;
    }

    public function canView($member = null)
    {
        return !str_starts_with((string) $this->Title, 'Hidden');
    }

    public function canEdit($member = null)
    {
        return !str_starts_with((string) $this->Title, 'Locked');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
