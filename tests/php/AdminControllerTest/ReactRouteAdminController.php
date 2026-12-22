<?php

namespace SilverStripe\Admin\Tests\AdminControllerTest;

use SilverStripe\Admin\AdminController;
use SilverStripe\Dev\TestOnly;

class ReactRouteAdminController extends AdminController implements TestOnly
{
    private static $url_segment = 'mytree/edit';
}
