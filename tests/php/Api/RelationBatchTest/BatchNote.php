<?php

namespace SilverStripe\Admin\Tests\Api\RelationBatchTest;

use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\NumericField;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class BatchNote extends DataObject implements TestOnly
{
    private static string $table_name = 'BatchNote';

    private static array $db = [
        'Title' => 'Varchar',
        'Sort' => 'Int',
    ];

    private static array $has_one = [
        'Parent' => BatchParent::class,
    ];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'), NumericField::create('ParentID'));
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
        return !str_starts_with((string) $this->Title, 'Hidden');
    }

    public function canEdit($member = null)
    {
        return !str_starts_with((string) $this->Title, 'Locked') && Permission::checkMember($member, 'ADMIN');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
