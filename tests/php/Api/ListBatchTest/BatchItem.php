<?php

namespace SilverStripe\Admin\Tests\Api\ListBatchTest;

use RuntimeException;
use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class BatchItem extends DataObject implements TestOnly
{
    private static string $table_name = 'ListBatchItem';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
    ];

    private static array $summary_fields = ['Title'];

    public function getCMSFields()
    {
        $fields = FieldList::create(TextField::create('Title'));
        if (Permission::check('ADMIN')) {
            $fields->push(TextField::create('Code'));
        }
        return $fields;
    }

    public function canView($member = null)
    {
        return Permission::check('CMS_ACCESS_CMSMain', 'any', $member) && $this->Title !== 'Hidden';
    }

    public function canEdit($member = null)
    {
        return Permission::check('EDIT_SITECONFIG', 'any', $member) && $this->Title !== 'Locked';
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::check('EDIT_SITECONFIG', 'any', $member);
    }

    public function canDelete($member = null)
    {
        return Permission::check('EDIT_SITECONFIG', 'any', $member);
    }

    public function validate(): ValidationResult
    {
        $result = parent::validate();
        if ($this->Title === 'Invalid') {
            $result->addFieldError('Title', 'The title is not allowed.');
        }
        return $result;
    }

    protected function onBeforeWrite()
    {
        parent::onBeforeWrite();
        if ($this->Title === 'Explode') {
            throw new RuntimeException('Secret detail 42');
        }
    }
}
