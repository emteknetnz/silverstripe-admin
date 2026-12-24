<?php

namespace SilverStripe\Admin\Tests\AdminRootControllerRedirectTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DataObject;

class RedirectTestWidget extends DataObject implements TestOnly
{
    private static $table_name = 'AdminRootControllerRedirectTest_Widget';

    private static $db = [
        'Title' => 'Varchar',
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
