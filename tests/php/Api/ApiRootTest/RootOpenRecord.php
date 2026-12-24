<?php

namespace SilverStripe\Admin\Tests\Api\ApiRootTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Permission;

class RootOpenRecord extends DataObject implements TestOnly
{
    private static string $table_name = 'RootOpenRecord';

    private static array $db = [
        'Title' => 'Varchar',
        'Code' => 'Varchar',
    ];

    private static array $summary_fields = ['Title', 'Code', 'CodeLabel'];

    private static array $field_labels = [
        'Title' => 'Headline & teaser',
        'Code' => 'Reference code',
        'CodeLabel' => 'Code label',
    ];

    public function getCodeLabel(): string
    {
        return 'Code: ' . $this->Code;
    }

    public function canView($member = null)
    {
        return true;
    }

    public function canCreate($member = null, $context = [])
    {
        return Permission::checkMember($member, 'ADMIN');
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
