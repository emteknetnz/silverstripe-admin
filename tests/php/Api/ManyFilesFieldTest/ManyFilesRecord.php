<?php

namespace SilverStripe\Admin\Tests\Api\ManyFilesFieldTest;

use SilverStripe\AssetAdmin\Forms\UploadField;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Image;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @method Image Cover()
 * @method ManyManyList<File> Documents()
 * @method ManyManyList<File> Pair()
 * @method ManyManyList<Image> Pictures()
 * @method HasManyList<File> Scans()
 */
class ManyFilesRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ManyFilesFieldTest_Record';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Cover' => Image::class,
    ];

    private static array $many_many = [
        'Documents' => File::class,
        'Pair' => File::class,
        'Pictures' => Image::class,
    ];

    private static array $has_many = [
        'Scans' => File::class . '.ScanOwner',
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            UploadField::create('Cover'),
            UploadField::create('Documents')->setFolderName('Many files')->setAllowedExtensions(['txt', 'png']),
            UploadField::create('Pair')->setAllowedMaxFileNumber(2),
            UploadField::create('Pictures')->setAllowedFileCategories('image/supported'),
            UploadField::create('Scans')
        );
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

    public function canDelete($member = null)
    {
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }
}
