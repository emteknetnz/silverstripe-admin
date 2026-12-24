<?php

namespace SilverStripe\Admin\Tests\Api\RelationEditableTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class EditableTag extends DataObject implements TestOnly
{
    private static string $table_name = 'RelationEditableTest_Tag';

    private static array $db = [
        'Title' => 'Varchar',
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
