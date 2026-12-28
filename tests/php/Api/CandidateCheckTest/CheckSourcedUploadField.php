<?php

namespace SilverStripe\Admin\Tests\Api\CandidateCheckTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataList;

class CheckSourcedUploadField extends CheckUploadField implements TestOnly
{
    public function getOptionSource(?array $ids = null): DataList
    {
        CheckRecord::$sourceCalls[] = $ids;
        return CheckFile::get()->filter('IsActive', true);
    }
}
