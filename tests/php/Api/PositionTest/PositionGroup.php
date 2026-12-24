<?php

namespace SilverStripe\Admin\Tests\Api\PositionTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class PositionGroup extends DataObject implements TestOnly
{
    private static string $table_name = 'PositionGroup';

    private static array $db = [
        'Title' => 'Varchar',
    ];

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
