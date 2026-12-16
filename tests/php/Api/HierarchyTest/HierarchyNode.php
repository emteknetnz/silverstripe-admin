<?php

namespace SilverStripe\Admin\Tests\Api\HierarchyTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\TextField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\Hierarchy\Hierarchy;
use SilverStripe\Security\Permission;

class HierarchyNode extends DataObject implements TestOnly
{
    private static string $table_name = 'HierarchyNode';

    private static array $extensions = [
        Hierarchy::class,
    ];

    private static array $db = [
        'Title' => 'Varchar',
        'Sort' => 'Int',
    ];

    public function getCMSFields()
    {
        return FieldList::create(TextField::create('Title'), TextField::create('ParentID'));
    }

    public function canView($member = null)
    {
        return $this->Title !== 'Hidden';
    }

    public function canEdit($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canDelete($member = null)
    {
        return Permission::checkMember($member, 'ADMIN');
    }

    public function canCreate($member = null, $context = [])
    {
        $parent = $context['Parent'] ?? null;
        if ($parent !== null && $parent->Title === 'Closed') {
            return false;
        }
        return Permission::checkMember($member, 'CMS_ACCESS_CMSMain');
    }
}
