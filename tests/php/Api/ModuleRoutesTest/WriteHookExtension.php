<?php

namespace SilverStripe\Admin\Tests\Api\ModuleRoutesTest;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;
use SilverStripe\ORM\DB;
use SilverStripe\ORM\DataObject;

class WriteHookExtension extends Extension implements TestOnly
{
    public static array $calls = [];

    public static bool $isThrowing = false;

    protected function onAfterWriteInTransaction(DataObject $record, array $names): void
    {
        WriteHookExtension::$calls[] = [
            'class' => $record->ClassName,
            'id' => (int) $record->ID,
            'title' => $record->Title,
            'names' => $names,
            'depth' => DB::get_conn()->transactionDepth(),
        ];
        if (WriteHookExtension::$isThrowing) {
            throw new ApiException(418, 'test_hook_refused', 'Refused by test hook.');
        }
    }
}
