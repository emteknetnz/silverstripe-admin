<?php

namespace SilverStripe\Admin\Tests\Contract\ShellFixturesTest;

use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

/**
 * @property string $Title
 * @property float $Price
 * @property int $Sort
 * @method FieldsRecord Parent()
 */
class FieldsRow extends DataObject implements TestOnly
{
    private static string $table_name = 'ShellFixturesTest_FieldsRow';

    private static array $db = [
        'Title' => 'Varchar',
        'Price' => 'Decimal',
        'Sort' => 'Int',
    ];

    private static array $has_one = [
        'Parent' => FieldsRecord::class,
    ];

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

    public function canEdit($member = null)
    {
        return parent::canEdit($member);
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
