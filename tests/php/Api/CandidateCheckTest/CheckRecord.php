<?php

namespace SilverStripe\Admin\Tests\Api\CandidateCheckTest;

use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\DropdownField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\ListboxField;
use SilverStripe\Forms\NumericField;
use SilverStripe\Forms\TextField;
use SilverStripe\Model\List\SS_List;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @method ManyManyList<CheckTag> Tags()
 * @method ManyManyList<CheckLabel> Labels()
 */
class CheckRecord extends DataObject implements TestOnly
{
    public static int $candidateCalls = 0;

    /**
     * The IDs that each call of a field's option source received
     */
    public static array $sourceCalls = [];

    private static string $table_name = 'CheckRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Other' => CheckTarget::class,
        'Image' => CheckFile::class,
        'Photo' => CheckFile::class,
        'Featured' => CheckTarget::class,
        'Sponsor' => CheckTarget::class,
    ];

    private static array $many_many = [
        'Tags' => CheckTag::class,
        'Labels' => CheckLabel::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            DropdownField::create('OtherID', 'Other', CheckTarget::get()->filter('IsActive', true)->map()),
            ListboxField::create('Tags', 'Tags', CheckTag::get()->filter('IsActive', true)->map()),
            CheckUploadField::create('Image'),
            CheckSourcedUploadField::create('Photo'),
            CheckTagField::create('Labels', 'Labels'),
            NumericField::create('FeaturedID')
        );
    }

    public function getSettingsFields(): FieldList
    {
        return FieldList::create(
            DropdownField::create('SponsorID', 'Sponsor', CheckTarget::get()->filter('IsActive', true)->map())
        );
    }

    public function getRelationCandidates(string $relation): ?SS_List
    {
        CheckRecord::$candidateCalls++;
        return $relation === 'Featured' ? CheckTarget::get()->filter('Title', 'Gamma') : null;
    }

    public function validate(): ValidationResult
    {
        $result = parent::validate();
        if ($this->Title === 'Invalid') {
            $result->addFieldError('Title', 'The title cannot be Invalid');
        }
        return $result;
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
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }
}
