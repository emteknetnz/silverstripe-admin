<?php

namespace SilverStripe\Admin\Tests\Api\SchemaContractTest;

use SilverStripe\AssetAdmin\Forms\UploadField;
use SilverStripe\Assets\Image;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\CompositeField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\ListboxField;
use SilverStripe\Forms\TextField;
use SilverStripe\Forms\Validation\CompositeValidator;
use SilverStripe\Forms\Validation\RequiredFieldsValidator;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Group;

/**
 * @property string $Title
 * @property int $ImageID
 */
class SchemaKeysRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'SchemaContractTest_SchemaKeysRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Image' => Image::class,
    ];

    private static array $many_many = [
        'Groups' => Group::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            CompositeField::create(TextField::create('Title'))->setName('Title'),
            UploadField::create('Image'),
            ListboxField::create('Groups', 'Groups', Group::get()->map())
        );
    }

    public function getCMSCompositeValidator(): CompositeValidator
    {
        $validator = parent::getCMSCompositeValidator();
        $validator->addValidator(RequiredFieldsValidator::create(['Image']));
        return $validator;
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return true;
    }

    public function canCreate($member = null, $context = [])
    {
        return true;
    }

    public function canDelete($member = null)
    {
        return true;
    }
}
