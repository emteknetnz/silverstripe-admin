<?php

namespace SilverStripe\Admin\Tests\Api\PickerOptionsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\DropdownField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\ListboxField;
use SilverStripe\Forms\NumericField;
use SilverStripe\Model\List\SS_List;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @method ManyManyList<PickerTag> Tags()
 */
class PickerRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'PickerRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Other' => PickerTarget::class,
        'Special' => PickerSubTarget::class,
        'Stranger' => PickerStranger::class,
        'Featured' => PickerTarget::class,
        'Hidden' => PickerTarget::class,
        'Locked' => PickerTarget::class,
        'Blocked' => PickerTarget::class,
        'Plain' => PickerTarget::class,
        'Chosen' => PickerTarget::class,
        'Sponsor' => PickerTarget::class,
    ];

    private static array $many_many = [
        'Tags' => PickerTag::class,
    ];

    public function getCMSFields()
    {
        $active = PickerTarget::get()->filter('IsActive', true)->map();
        $locked = DropdownField::create('LockedID', 'Locked', $active);
        return FieldList::create(
            DropdownField::create('OtherID', 'Other', $active),
            DropdownField::create('SpecialID', 'Special', PickerSubTarget::get()->map()),
            DropdownField::create('StrangerID', 'Stranger', PickerStranger::get()->map()),
            DropdownField::create('FeaturedID', 'Featured', $active),
            $locked->performReadonlyTransformation(),
            DropdownField::create('BlockedID', 'Blocked', $active)->setDisabled(true),
            NumericField::create('PlainID'),
            PickerSourceField::create('Chosen'),
            ListboxField::create('Tags', 'Tags', PickerTag::get()->filter('IsActive', true)->map())
        );
    }

    public function getSettingsFields(): FieldList
    {
        return FieldList::create(DropdownField::create('SponsorID', 'Sponsor', PickerTarget::get()->map()));
    }

    public function getRelationCandidates(string $relation): ?SS_List
    {
        return $relation === 'Featured' ? PickerTarget::get()->filter('Title', 'Gamma') : null;
    }

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain') && $this->Title !== 'Hidden';
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }

    public function canCreate($member = null, $context = [])
    {
        $parent = $context['Parent'] ?? null;
        if ($parent && $parent->Title === 'Closed') {
            return false;
        }
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
