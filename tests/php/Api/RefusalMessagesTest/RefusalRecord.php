<?php

namespace SilverStripe\Admin\Tests\Api\RefusalMessagesTest;

use SilverStripe\Core\Validation\ValidationException;
use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\Forms\Validation\CompositeValidator;
use SilverStripe\Forms\Validation\RequiredFieldsValidator;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class RefusalRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'RefusalRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
    ];

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            TextField::create('Code')
        );
    }

    public function getCMSCompositeValidator(): CompositeValidator
    {
        $validator = parent::getCMSCompositeValidator();
        $validator->addValidator(RequiredFieldsValidator::create(['Title', 'Code']));
        return $validator;
    }

    public function validate(): ValidationResult
    {
        $result = parent::validate();
        if ($this->Title === 'Three wrong') {
            $result->addFieldError('Title', 'The title is wrong');
            $result->addError('The record is wrong');
            $result->addFieldError('Code', 'The code is wrong');
        }
        if ($this->Title === 'Html second') {
            $result->addFieldError('Title', 'The title is wrong');
            $result->addError('<b>Bold</b> &amp; more', ValidationResult::TYPE_ERROR, '', ValidationResult::CAST_HTML);
        }
        if ($this->Title === 'Coded') {
            $result->addFieldError('Title', 'The title is taken', ValidationResult::TYPE_ERROR, 'taken');
        }
        if ($this->Title === 'One wrong') {
            $result->addFieldError('Code', 'The code is wrong');
        }
        return $result;
    }

    protected function onBeforeWrite()
    {
        parent::onBeforeWrite();
        if ($this->Title === 'No message') {
            throw new ValidationException(ValidationResult::create());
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
}
