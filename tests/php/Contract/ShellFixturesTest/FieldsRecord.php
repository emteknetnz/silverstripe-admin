<?php

namespace SilverStripe\Admin\Tests\Contract\ShellFixturesTest;

use SilverStripe\Admin\Forms\DependentCompositeField;
use SilverStripe\AssetAdmin\Forms\UploadField;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Image;
use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\CompositeField;
use SilverStripe\Forms\CurrencyField;
use SilverStripe\Forms\DateField;
use SilverStripe\Forms\DatetimeField;
use SilverStripe\Forms\EmailField;
use SilverStripe\Forms\FieldGroup;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\GroupedDropdownField;
use SilverStripe\Forms\HeaderField;
use SilverStripe\Forms\HTMLReadonlyField;
use SilverStripe\Forms\LabelField;
use SilverStripe\Forms\LookupField;
use SilverStripe\Forms\MoneyField;
use SilverStripe\Forms\OptionsetField;
use SilverStripe\Forms\SearchableDropdownField;
use SilverStripe\Forms\SelectionGroup;
use SilverStripe\Forms\SelectionGroup_Item;
use SilverStripe\Forms\TextField;
use SilverStripe\Forms\TimeField;
use SilverStripe\Forms\ToggleCompositeField;
use SilverStripe\Forms\UrlField;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @property string $Title
 * @property string $Description
 * @property bool $IsAvailable
 * @property string $Category
 * @property int $Stock
 * @property string $Code
 * @property string $Supplier
 * @property string $Delivery
 * @property string $PostCode
 * @property string $PickupStore
 * @property string $Warranty
 * @property string $Colour
 * @property string $Finish
 * @property string $Email
 * @property string $Website
 * @property float $Cost
 * @property string $ListPriceCurrency
 * @property float $ListPriceAmount
 * @property string $Grade
 * @property string $Shipping
 * @property string $Region
 * @property string $ReleaseDate
 * @property string $OpensAt
 * @property string $LastChecked
 * @property int $FeaturedTag
 * @method Image Image()
 * @method HasManyList<FieldsRow> Rows()
 * @method ManyManyList<FieldsTag> Tags()
 * @method ManyManyList<File> Files()
 */
class FieldsRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ShellFixturesTest_FieldsRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Description' => 'Text',
        'IsAvailable' => 'Boolean',
        'Category' => 'Enum("Alpha,Beta,Gamma","Alpha")',
        'Stock' => 'Int',
        'Code' => 'Varchar',
        'Supplier' => 'Varchar',
        'Delivery' => 'Varchar',
        'PostCode' => 'Varchar',
        'PickupStore' => 'Varchar',
        'Warranty' => 'Varchar',
        'Colour' => 'Varchar',
        'Finish' => 'Varchar',
        'Email' => 'Varchar',
        'Website' => 'Varchar',
        'Cost' => 'Currency',
        'ListPrice' => 'Money',
        'Grade' => 'Enum("A,B,C")',
        'Shipping' => 'Enum("Standard,Express,Collect","Standard")',
        'Region' => 'Varchar',
        'ReleaseDate' => 'Date',
        'OpensAt' => 'Time',
        'LastChecked' => 'Datetime',
        'FeaturedTag' => 'Int',
    ];

    private static array $has_one = [
        'Image' => Image::class,
    ];

    private static array $has_many = [
        'Rows' => FieldsRow::class,
    ];

    private static array $many_many = [
        'Tags' => FieldsTag::class,
        'Files' => File::class,
    ];

    public function getCMSFields()
    {
        $fields = parent::getCMSFields();
        $fields->removeByName(['Image', 'ImageID', 'Files', 'Rows', 'Tags', 'Code', 'Supplier', 'Delivery', 'PostCode', 'PickupStore', 'Warranty', 'Colour', 'Finish', 'Email', 'Website', 'Cost', 'ListPrice', 'Grade', 'Shipping', 'Region', 'ReleaseDate', 'OpensAt', 'LastChecked', 'FeaturedTag']);
        $fields->addFieldsToTab('Root.Main', [
            GridField::create('Rows', 'Rows', $this->Rows()),
            GridField::create('Tags', 'Tags', $this->Tags()),
        ]);
        $fields->addFieldToTab('Root.Kinds', CompositeField::create(
            FieldGroup::create('Codes', TextField::create('Code'), TextField::create('Supplier'))
        ));
        $fields->addFieldsToTab('Root.Kinds', [
            ToggleCompositeField::create('MoreDetails', 'More details', [TextField::create('Warranty', 'Warranty')]),
            SelectionGroup::create('Delivery', [
                SelectionGroup_Item::create('post', TextField::create('PostCode', 'Post code'), 'By post'),
                SelectionGroup_Item::create('pickup', TextField::create('PickupStore', 'Pickup store'), 'Pick up'),
            ])->setTitle('Delivery'),
            DependentCompositeField::create(
                'Appearance',
                'FieldsRecord',
                [TextField::create('Colour'), TextField::create('Finish')],
                ['Finish' => ['fields' => ['Colour'], 'callback' => fn (array $dependencies, FormField $field) => null]]
            )->setLegend('Appearance'),
            EmailField::create('Email'),
            UrlField::create('Website'),
            CurrencyField::create('Cost'),
            MoneyField::create('ListPrice'),
            LookupField::create('Grade', 'Grade', ['A' => 'A', 'B' => 'B', 'C' => 'C']),
            OptionsetField::create('Shipping', 'Shipping', ['Standard' => 'Standard', 'Express' => 'Express', 'Collect' => 'Collect']),
            GroupedDropdownField::create('Region', 'Region', [
                'Europe' => ['north' => 'North', 'south' => 'South'],
                'Asia' => ['east' => 'East', 'west' => 'West'],
            ]),
            DateField::create('ReleaseDate', 'Release date'),
            TimeField::create('OpensAt', 'Opens at'),
            DatetimeField::create('LastChecked', 'Last checked'),
            SearchableDropdownField::create('FeaturedTag', 'Featured tag', FieldsTag::get()),
            UploadField::create('Image', 'Image')->setIsMultiUpload(false),
            UploadField::create('Files', 'Files')->setFolderName('product-files'),
            HeaderField::create('KindsHeader', 'Other kinds', 3),
            LabelField::create('KindsNote', 'Every other kind of field'),
            HTMLReadonlyField::create('Preview', 'Preview', '<p>Ships <strong>fast</strong></p>'),
        ]);
        return $fields;
    }

    public function validate(): ValidationResult
    {
        $result = parent::validate();
        if (trim((string) $this->Title) === '') {
            $result->addFieldError('Title', 'Title is required');
        }
        return $result;
    }

    public function canView($member = null): bool
    {
        return Permission::check('CMS_ACCESS_' . FieldsAdmin::class, 'any', $member);
    }
}
