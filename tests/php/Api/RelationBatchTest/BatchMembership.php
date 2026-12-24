<?php

namespace SilverStripe\Admin\Tests\Api\RelationBatchTest;

use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class BatchMembership extends DataObject implements TestOnly
{
    private static string $table_name = 'BatchMembership';

    private static array $db = [
        'Role' => 'Varchar',
        'Sort' => 'Int',
    ];

    private static array $has_one = [
        'Parent' => BatchParent::class,
        'Tag' => BatchTag::class,
    ];

    public function validate(): ValidationResult
    {
        $result = parent::validate();
        if ($this->Role === 'Invalid') {
            $result->addFieldError('Role', 'The role cannot be Invalid');
        }
        return $result;
    }

    public function canView($member = null)
    {
        return parent::canView($member);
    }

    public function canEdit($member = null)
    {
        return parent::canEdit($member);
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
