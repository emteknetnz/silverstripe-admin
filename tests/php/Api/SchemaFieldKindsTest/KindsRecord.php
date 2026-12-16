<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\SearchableDropdownField;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\TextField;
use SilverStripe\Forms\TreeMultiselectField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

/**
 * @method KindsTag Owner()
 * @method KindsNote Note()
 * @method HasManyList<KindsItem> LineItems()
 * @method HasManyList<KindsNote> Notes()
 * @method HasManyList<KindsSecret> Secrets()
 * @method ManyManyList<KindsTag> Tags()
 * @method ManyManyList<KindsTag> LinkedTags()
 * @method ManyManyList<KindsTag> Favourites()
 * @method ManyManyList<KindsSecret> SecretTags()
 * @method ManyManyList<Group> Viewers()
 */
class KindsRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'KindsRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
    ];

    private static array $has_one = [
        'Owner' => KindsTag::class,
        'Note' => KindsNote::class,
    ];

    private static array $has_many = [
        'LineItems' => KindsItem::class,
        'Notes' => KindsNote::class,
        'Secrets' => KindsSecret::class,
    ];

    private static array $many_many = [
        'Tags' => KindsTag::class,
        'LinkedTags' => KindsTag::class,
        'Favourites' => KindsTag::class,
        'SecretTags' => KindsSecret::class,
        'Viewers' => Group::class,
    ];

    private static array $many_many_extraFields = [
        'LinkedTags' => ['SortOrder' => 'Int'],
    ];

    private static array $field_labels = [
        'LineItems' => 'Line items',
    ];

    public function getApiRelationChildTypes(string $relation, Member $member): ?array
    {
        return $relation === 'Favourites' ? [] : null;
    }

    public function getCMSFields()
    {
        return FieldList::create(TabSet::create(
            'Root',
            Tab::create(
                'Main',
                TextField::create('Title'),
                SearchableDropdownField::create('Owner', 'Owner', KindsTag::get()),
                SearchableDropdownField::create('Note', 'Note', KindsNote::get()),
                KindsTagField::create('Tags', 'Tags', KindsTag::get()),
                KindsTagField::create('SecretTags', 'Secret tags', KindsSecret::get()),
                TreeMultiselectField::create('Viewers', 'Viewers', Group::class),
                KindsLayoutField::create('Area'),
                KindsHiddenLayoutField::create('Board')
            ),
            Tab::create(
                'Related',
                GridField::create('LineItems', false, $this->LineItems()),
                TextField::create('Code'),
                GridField::create('LinkedTags', 'Linked tags', $this->LinkedTags()),
                GridField::create('Favourites', 'Favourites', $this->Favourites()),
                GridField::create('Notes', 'Notes', $this->Notes()),
                GridField::create('Secrets', 'Secrets', $this->Secrets()),
                GridField::create('Orphan', 'Orphan', KindsTag::get())
            )
        ));
    }

    public function getSettingsFields(): FieldList
    {
        return FieldList::create(SearchableDropdownField::create('Owner', 'Owner', KindsTag::get()));
    }

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canDelete($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }
}
