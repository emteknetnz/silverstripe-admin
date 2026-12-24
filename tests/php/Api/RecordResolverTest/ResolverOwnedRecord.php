<?php

namespace SilverStripe\Admin\Tests\Api\RecordResolverTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class ResolverOwnedRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'ResolverOwnedRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_one = [
        'Owner' => ResolverOwner::class,
    ];

    public function canView($member = null)
    {
        return false;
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
