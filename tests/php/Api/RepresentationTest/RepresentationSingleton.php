<?php

namespace SilverStripe\Admin\Tests\Api\RepresentationTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class RepresentationSingleton extends DataObject implements TestOnly
{
    private static string $table_name = 'RepresentationSingleton';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    public static function current(): RepresentationSingleton
    {
        $record = RepresentationSingleton::get()->first();
        if (!$record) {
            $record = RepresentationSingleton::create();
            $record->write();
        }
        return $record;
    }

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'));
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
