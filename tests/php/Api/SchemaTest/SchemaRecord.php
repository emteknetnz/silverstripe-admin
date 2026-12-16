<?php

namespace SilverStripe\Admin\Tests\Api\SchemaTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\CheckboxField;
use SilverStripe\Forms\CompositeField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\HTMLEditor\HTMLEditorField;
use SilverStripe\Forms\LiteralField;
use SilverStripe\Forms\SearchableMultiDropdownField;
use SilverStripe\Forms\Tab;
use SilverStripe\Forms\TabSet;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @method SchemaFile Image()
 * @method ManyManyList<SchemaTag> Tags()
 */
class SchemaRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'SchemaRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Body' => 'HTMLText',
        'Price' => 'Money',
        'Code' => 'Varchar',
        'Subtitle' => 'Varchar',
        'IsFeatured' => 'Boolean',
        'Notes' => 'Varchar',
    ];

    private static array $has_one = [
        'Image' => SchemaFile::class,
    ];

    private static array $many_many = [
        'Tags' => SchemaTag::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TabSet::create(
            'Root',
            Tab::create(
                'Main',
                TextField::create('Title')->setCustomValidationMessage('A title is needed'),
                HTMLEditorField::create('Body'),
                SchemaPriceField::create('Price'),
                SchemaUrlField::create('Code'),
                CompositeField::create(TextField::create('Subtitle'))->setName('Subtitle'),
                CheckboxField::create('IsFeatured'),
                SchemaUploadField::create('Image'),
                SearchableMultiDropdownField::create('Tags', 'Tags', SchemaTag::get())->setIsLazyLoaded(true),
                TextField::create('Unmapped'),
                LiteralField::create('Intro', '<p>Read <em>this</em></p>')
            )
        ));
    }

    public function getSettingsFields(): FieldList
    {
        return FieldList::create(TextField::create('Notes'));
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
