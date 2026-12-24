<?php

namespace SilverStripe\Admin\Tests\Api\RelationsTest;

use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RelationMembership extends DataObject implements TestOnly
{
    private static string $table_name = 'RelationMembership';

    private static array $db = [
        'Role' => 'Varchar',
        'Sort' => 'Int',
    ];

    private static array $has_one = [
        'Parent' => RelationParent::class,
        'Tag' => RelationTag::class,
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
