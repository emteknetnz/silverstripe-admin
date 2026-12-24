<?php

namespace SilverStripe\Admin\Tests\Api\CandidateCheckTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class CheckTag extends DataObject implements TestOnly
{
    private static string $table_name = 'CheckTag';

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
