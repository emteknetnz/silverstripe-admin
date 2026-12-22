<?php

namespace SilverStripe\Admin\Tests\GridFieldItemRequestInAdminTest;

use SilverStripe\Admin\AdminController;
use SilverStripe\Dev\TestOnly;

class ItemAdminController extends AdminController implements TestOnly
{
    private static $url_segment = 'gridfield-item-test';
}
