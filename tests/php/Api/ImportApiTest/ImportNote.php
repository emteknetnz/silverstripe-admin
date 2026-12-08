<?php

namespace SilverStripe\Admin\Tests\Api\ImportApiTest;

use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

/**
 * @property string $Title
 * @property string $Email
 */
class ImportNote extends DataObject implements TestOnly
{
    private static string $table_name = 'ImportApiTest_ImportNote';

    private static array $db = [
        'Title' => 'Varchar',
        'Email' => 'Varchar',
    ];

    public function validate(): ValidationResult
    {
        $result = parent::validate();
        if (trim((string) $this->Title) === '') {
            $result->addFieldError('Title', 'Title is required');
        }
        return $result;
    }

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canDelete($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'SITETREE_REORGANISE');
    }
}
