<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFieldKindsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

/**
 * @method KindsRecord Record()
 */
class KindsItem extends DataObject implements TestOnly
{
    private static string $table_name = 'KindsItem';

    private static array $db = [
        'Title' => 'Varchar',
        'Sort' => 'Int',
        'Password' => 'Varchar',
    ];

    private static array $has_one = [
        'Record' => KindsRecord::class,
    ];

    private static array $summary_fields = [
        'Title' => 'Item title',
        'Summary' => 'Summary text',
    ];

    public function getSummary(): string
    {
        return 'Summary of ' . $this->Title;
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'EDIT_SITECONFIG');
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
