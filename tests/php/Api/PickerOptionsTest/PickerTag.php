<?php

namespace SilverStripe\Admin\Tests\Api\PickerOptionsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class PickerTag extends DataObject implements TestOnly
{
    private static string $table_name = 'PickerTag';

    private static array $db = [
        'Title' => 'Varchar',
        'IsActive' => 'Boolean',
    ];

    public function canView($member = null)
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
