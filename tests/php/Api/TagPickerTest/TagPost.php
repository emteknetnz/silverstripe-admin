<?php

namespace SilverStripe\Admin\Tests\Api\TagPickerTest;

use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;
use SilverStripe\TagField\TagField;

/**
 * @property string $Title
 * @method \SilverStripe\ORM\ManyManyList<TagItem> Tags()
 */
class TagPost extends DataObject implements TestOnly
{
    private static string $table_name = 'TagPickerTest_TagPost';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $many_many = [
        'Tags' => TagItem::class,
    ];

    public function getCMSFields()
    {
        $fields = parent::getCMSFields();
        $fields->removeByName('Tags');
        $fields->addFieldToTab('Root.Main', TagField::create('Tags', 'Tags', TagItem::get(), $this->Tags()));
        return $fields;
    }

    public function validate(): ValidationResult
    {
        $result = parent::validate();
        if (!$this->Title) {
            $result->addFieldError('Title', 'Title is required');
        }
        return $result;
    }

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canDelete($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }
}
