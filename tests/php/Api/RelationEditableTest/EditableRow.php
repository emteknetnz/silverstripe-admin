<?php

namespace SilverStripe\Admin\Tests\Api\RelationEditableTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

/**
 * @method EditableParent Parent()
 */
class EditableRow extends DataObject implements TestOnly
{
    private static string $table_name = 'RelationEditableTest_Row';

    private static array $db = [
        'Title' => 'Varchar(100)',
        'Price' => 'Decimal(9,2)',
        'Quantity' => 'Int',
        'IsActive' => 'Boolean',
        'Notes' => 'Text',
        'Secret' => 'Varchar',
    ];

    private static array $has_one = [
        'Parent' => EditableParent::class,
    ];

    public function getSummary(): string
    {
        return 'Summary of ' . $this->Title;
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
    }

    public function canDelete($member = null)
    {
        return parent::canDelete($member);
    }
}
