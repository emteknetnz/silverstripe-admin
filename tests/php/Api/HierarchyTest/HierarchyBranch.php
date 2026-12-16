<?php

namespace SilverStripe\Admin\Tests\Api\HierarchyTest;

class HierarchyBranch extends HierarchyNode
{
    private static string $table_name = 'HierarchyBranch';

    private static array $allowed_children = ['*' . HierarchyLeaf::class];

    private static bool $can_be_root = false;
}
