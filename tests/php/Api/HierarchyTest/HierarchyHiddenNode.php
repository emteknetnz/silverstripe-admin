<?php

namespace SilverStripe\Admin\Tests\Api\HierarchyTest;

use SilverStripe\ORM\HiddenClass;

class HierarchyHiddenNode extends HierarchyNode implements HiddenClass
{
    private static string $table_name = 'HierarchyHiddenNode';
}
