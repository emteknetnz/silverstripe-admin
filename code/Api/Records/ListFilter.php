<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\ORM\DataList;
use SilverStripe\Security\Member;

/**
 * A filter of a served entry, for a question that one database field cannot answer. "filter[<name>]=value" calls it.
 */
interface ListFilter
{
    /**
     * @return DataList The narrowed list, in the order of the given one
     * @throws ApiException 400 for a value that the filter does not take
     */
    public function apply(DataList $list, string $value, Member $member): DataList;
}
