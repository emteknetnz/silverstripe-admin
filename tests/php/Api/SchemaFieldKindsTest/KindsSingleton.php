<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\Security\Permission;

/**
 * @method ManyManyList<KindsTag> Tags()
 */
class KindsSingleton extends DataObject implements TestOnly
{
    private static string $table_name = 'KindsSingleton';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $many_many = [
        'Tags' => KindsTag::class,
    ];

    public static function current(): KindsSingleton
    {
        $record = KindsSingleton::get()->first();
        if (!$record) {
            $record = KindsSingleton::create();
            $record->write();
        }
        return $record;
    }

    public function getCMSFields()
    {
        return FieldList::create(
            TextField::create('Title'),
            KindsTagField::create('Tags', 'Tags', KindsTag::get())
        );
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
