<?php

namespace SilverStripe\Admin\Tests\Api\CandidateCheckTest;

use SilverStripe\ORM\DataList;

class CheckSourcedUploadField extends CheckUploadField
{
    public function getOptionSource(): DataList
    {
        return CheckFile::get()->filter('IsActive', true);
    }
}
