<?php

namespace SilverStripe\Admin\Tests\Api\ApiRootTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RootSecuredRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'RootSecuredRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
    ];

    private static array $field_labels = [
        'Code' => 'Reference code',
    ];

    public function canView($member = null)
    {
        return true;
    }

    public function canCreate($member = null, $context = [])
    {
        return true;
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
