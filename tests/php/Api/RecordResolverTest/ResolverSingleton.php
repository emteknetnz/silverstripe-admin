<?php

namespace SilverStripe\Admin\Tests\Api\RecordResolverTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class ResolverSingleton extends DataObject implements TestOnly
{
    private static string $table_name = 'ResolverSingleton';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    public static function current(): ResolverSingleton
    {
        $record = ResolverSingleton::get()->first();
        if (!$record) {
            $record = ResolverSingleton::create();
            $record->write();
        }
        return $record;
    }

    public function canView($member = null)
    {
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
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
