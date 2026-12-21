<?php

namespace SilverStripe\Admin\Tests\Api\ListTest;

use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Core\Config\Config;

class ListFixtures
{
    public const CLASSES = [
        ListRecord::class,
        ListSubRecord::class,
        ListTypedRecord::class,
        ListNumberRecord::class,
        ListHookedRecord::class,
        ListSecuredRecord::class,
        ListClosedRecord::class,
        ListContextRecord::class,
        ListSingleton::class,
        ListVersionedRecord::class,
        ListOwnerRecord::class,
        ListPart::class,
        ListFormQueryRecord::class,
    ];

    public static function serve(): void
    {
        $module = 'list-test';
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => ListRecord::class, 'module' => $module, 'name' => 'records', 'exclude' => [ListSubRecord::class]],
            ['class' => ListSubRecord::class, 'module' => $module, 'name' => 'sub-records'],
            [
                'class' => ListTypedRecord::class,
                'module' => $module,
                'name' => 'typed-records',
                'list_fields' => ['Code', 'Rank', 'IsActive'],
            ],
            ['class' => ListNumberRecord::class, 'module' => $module, 'name' => 'numbers'],
            ['class' => ListHookedRecord::class, 'module' => $module, 'name' => 'hooked-records'],
            [
                'class' => ListSecuredRecord::class,
                'module' => $module,
                'name' => 'secured-records',
                'permission' => 'CMS_ACCESS_CMSMain',
            ],
            ['class' => ListClosedRecord::class, 'module' => $module, 'name' => 'closed-records'],
            [
                'class' => ListContextRecord::class,
                'module' => $module,
                'name' => 'context-records',
                'context_only' => true,
            ],
            [
                'class' => ListSingleton::class,
                'module' => $module,
                'name' => 'singleton',
                'singleton' => true,
                'record_method' => 'current',
            ],
            ['class' => ListVersionedRecord::class, 'module' => $module, 'name' => 'versioned-records'],
            ['class' => ListOwnerRecord::class, 'module' => $module, 'name' => 'owner-records'],
            ['class' => ListPart::class, 'module' => $module, 'name' => 'parts'],
            ['class' => ListFormQueryRecord::class, 'module' => $module, 'name' => 'form-query-records'],
        ]);
        ListHookedRecord::$calls = [];
    }
}
