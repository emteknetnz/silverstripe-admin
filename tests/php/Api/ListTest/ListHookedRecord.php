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

    public function filterApiViewable(array $records, Member $member): array
    {
        ListHookedRecord::$calls[] = [
            'memberID' => $member->ID,
            'classes' => array_map(fn (DataObject $record) => $record::class, $records),
        ];
        return array_values(array_filter(
            $records,
            fn (DataObject $record) => !str_starts_with((string) $record->Title, 'Hidden')
        ));
    }

    public function canView($member = null)
    {
        return !str_starts_with((string) $this->Title, 'Hidden');
    }
}
