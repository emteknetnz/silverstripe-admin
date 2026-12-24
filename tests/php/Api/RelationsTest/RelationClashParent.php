<?php

namespace SilverStripe\Admin\Tests\Api\RelationsTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\HasManyList;
use SilverStripe\ORM\ManyManyList;

/**
 * @method HasManyList<RelationNote> ABNotes()
 * @method ManyManyList<RelationTag> AbNotes()
 */
class RelationClashParent extends DataObject implements TestOnly
{
    private static string $table_name = 'RelationClashParent';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $has_many = [
        'ABNotes' => RelationNote::class . '.ClashParent',
    ];

    private static array $many_many = [
        'AbNotes' => RelationTag::class,
    ];

    public function canView($member = null)
    {
        return parent::canView($member);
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
