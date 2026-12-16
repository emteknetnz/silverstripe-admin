<?php

namespace SilverStripe\Admin\Tests\Api\HierarchyTest;

class HierarchyLeaf extends HierarchyNode
{
    private static string $table_name = 'HierarchyLeaf';

    private static string $allowed_children = 'none';

    private static string $class_description = 'A leaf node';
}
