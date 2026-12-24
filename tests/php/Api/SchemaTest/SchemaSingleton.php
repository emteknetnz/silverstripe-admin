<?php

namespace SilverStripe\Admin\Tests\Api\SchemaTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class SchemaSingleton extends DataObject implements TestOnly
{
    private static string $table_name = 'SchemaSingleton';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    public static function current(): SchemaSingleton
    {
        $record = SchemaSingleton::get()->first();
        if (!$record) {
            $record = SchemaSingleton::create();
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
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
