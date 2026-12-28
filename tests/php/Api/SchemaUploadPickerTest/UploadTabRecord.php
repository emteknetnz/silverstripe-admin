<?php

namespace SilverStripe\Admin\Tests\Api\SchemaUploadPickerTest;

use SilverStripe\AssetAdmin\Forms\UploadField;
use SilverStripe\Assets\Image;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

/**
 * @method Image Image()
 */
class UploadTabRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'UploadTabRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Image' => Image::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TabSet::create(
                'Root',
                Tab::create(
                    'Main',
                    TextField::create('Title'),
                    UploadField::create('Image', 'Image')->setFolderName('Schema read')
                )
            )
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
