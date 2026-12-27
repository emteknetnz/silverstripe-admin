<?php

namespace SilverStripe\Admin\Tests\Api\CandidateCheckTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataList;

class CheckSourcedUploadField extends CheckUploadField implements TestOnly
{
    public function getOptionSource(): DataList
    {
        return CheckFile::get()->filter('IsActive', true);
    }
}
