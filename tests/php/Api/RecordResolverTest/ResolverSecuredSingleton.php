<?php

namespace SilverStripe\Admin\Tests\Api\RecordResolverTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class ResolverSecuredSingleton extends DataObject implements TestOnly
{
    private static string $table_name = 'ResolverSecuredSingleton';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    public static function current(): ResolverSecuredSingleton
    {
        $record = ResolverSecuredSingleton::get()->first();
        if (!$record) {
            $record = ResolverSecuredSingleton::create();
            $record->write();
        }
        return $record;
    }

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
