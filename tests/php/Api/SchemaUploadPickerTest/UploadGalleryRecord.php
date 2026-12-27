<?php

namespace SilverStripe\Admin\Tests\Api\SchemaUploadPickerTest;

use SilverStripe\AssetAdmin\Forms\UploadField;
use SilverStripe\Assets\Image;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @method ManyManyList<Image> Gallery()
 */
class UploadGalleryRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'UploadGalleryRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $many_many = [
        'Gallery' => Image::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            UploadField::create('Gallery', 'Gallery')
        );
    }

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canDelete($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }
}
