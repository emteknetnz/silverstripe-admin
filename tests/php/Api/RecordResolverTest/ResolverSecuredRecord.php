<?php

namespace SilverStripe\Admin\Tests\Api\RecordResolverTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class ResolverSecuredRecord extends DataObject implements TestOnly
{
    public static int $canViewCalls = 0;

    private static string $table_name = 'ResolverSecuredRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Visible' => 'Boolean',
    ];

    public function canView($member = null)
    {
        ResolverSecuredRecord::$canViewCalls++;
        return (bool) $this->Visible;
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
