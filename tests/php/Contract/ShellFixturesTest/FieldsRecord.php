<?php

namespace SilverStripe\Admin\Tests\Contract\ShellFixturesTest;

use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

/**
 * @property string $Title
 * @property string $Description
 * @property bool $IsAvailable
 * @property string $Category
 * @property int $Stock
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
}
