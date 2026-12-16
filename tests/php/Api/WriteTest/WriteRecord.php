<?php

namespace SilverStripe\Admin\Tests\Api\WriteTest;

use Error;
use RuntimeException;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\DropdownField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\HTMLEditor\HTMLEditorField;
use SilverStripe\Forms\ListboxField;
use SilverStripe\Forms\MoneyField;
use SilverStripe\Forms\ReadonlyField;
use SilverStripe\Forms\TextField;
use SilverStripe\Forms\Validation\CompositeValidator;
use SilverStripe\Forms\Validation\RequiredFieldsValidator;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Security\Permission;

/**
 * @method ManyManyList<WriteTag> Tags()
 * @method ManyManyList<WriteLabel> Labels()
 */
class WriteRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'WriteRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Body' => 'HTMLText',
        'Price' => 'Money',
        'Code' => 'Varchar',
        'Legacy' => 'Varchar',
        'Internal' => 'Varchar',
        'Summary' => 'Varchar',
        'Notes' => 'Varchar',
    ];

    private static array $has_one = [
        'Other' => WriteOther::class,
        'Image' => WriteFile::class,
    ];

    private static array $many_many = [
        'Tags' => WriteTag::class,
        'Labels' => WriteLabel::class,
    ];

    public function getCMSFields()
    {
        $fields = FieldList::create(
            TextField::create('Title'),
            HTMLEditorField::create('Body'),
            MoneyField::create('Price'),
            ReadonlyField::create('Code'),
            DropdownField::create('OtherID', 'Other', WriteOther::get()->map()),
            WriteUploadField::create('Image'),
            ListboxField::create('Tags', 'Tags', WriteTag::get()->map()),
            WriteTagField::create('Labels', 'Labels', WriteLabel::get()),
            WriteLegacyField::create('Legacy'),
            TextField::create('Unmapped')
        );
        if (Permission::check('ADMIN')) {
            $fields->push(TextField::create('Notes'));
        }
        return $fields;
    }

    public function getSettingsFields(): FieldList
    {
        return FieldList::create(TextField::create('Summary'));
    }

    public function getCMSCompositeValidator(): CompositeValidator
    {
        $validator = parent::getCMSCompositeValidator();
        $validator->addValidator(RequiredFieldsValidator::create(['Title']));
        return $validator;
    }

    public function validate(): ValidationResult
    {
        $result = parent::validate();
        if ($this->Title === 'Invalid') {
            $result->addFieldError('Title', 'The title cannot be Invalid');
        }
        if ($this->Title === 'Needs image' && !$this->ImageID) {
            $result->addFieldError('Image', 'An image is needed');
        }
        if ($this->Title === 'Bad unmapped') {
            $result->addFieldError('Unmapped', 'Unmapped is wrong');
        }
        if ($this->Title === 'Bad record') {
            $result->addError('The record is wrong');
        }
        return $result;
    }

    protected function onAfterWrite()
    {
        parent::onAfterWrite();
        if ($this->Title === 'Error after write') {
            WriteNote::create(['Title' => 'Side row'])->write();
            throw new Error('Boom after write');
        }
        if ($this->Title === 'Exception after write') {
            WriteNote::create(['Title' => 'Side row'])->write();
            throw new RuntimeException('Boom after write');
        }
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
        return Permission::checkMember($member, 'ADMIN');
    }
}
