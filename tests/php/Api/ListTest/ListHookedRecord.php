<?php

namespace SilverStripe\Admin\Tests\Api\ListTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

class ListHookedRecord extends DataObject implements TestOnly
{
    public static array $calls = [];

    private static string $table_name = 'ListHookedRecord';

    private static array $db = [
        'Title' => 'Varchar',
    ];

    private static array $summary_fields = [
        'Title',
    ];

    private static array $api_view_columns = ['Title'];

    public function filterApiViewable(array $rows, Member $member): array
    {
        ListHookedRecord::$calls[] = [
            'memberID' => $member->ID,
            'rows' => $rows,
        ];
        $visible = array_filter($rows, fn (array $row) => !str_starts_with((string) $row['Title'], 'Hidden'));
        return array_reverse(array_map(fn (array $row) => (int) $row['ID'], array_values($visible)));
    }

    public function canView($member = null)
    {
        return !str_starts_with((string) $this->Title, 'Hidden');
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
