<?php

namespace SilverStripe\Admin\Tests\Api\ListFiltersTest;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Records\ListFilter;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataList;
use SilverStripe\Security\Member;

class TitleStartFilter implements ListFilter, TestOnly
{
    public static array $calls = [];

    public function apply(DataList $list, string $value, Member $member): DataList
    {
        TitleStartFilter::$calls[] = [
            'value' => $value,
            'memberID' => $member->ID,
        ];
        if ($value === 'bad') {
            throw new ApiException(400, 'invalid_filter', 'Bad value');
        }
        return $list->filter('Title:StartsWith', $value);
    }
}
