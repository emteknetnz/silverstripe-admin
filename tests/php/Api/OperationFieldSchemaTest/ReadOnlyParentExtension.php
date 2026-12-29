<?php

namespace SilverStripe\Admin\Tests\Api\OperationFieldSchemaTest;

use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;

class ReadOnlyParentExtension extends Extension implements TestOnly
{
    private static bool $is_parent_read_only = false;

    protected function updateSettingsFields(FieldList $fields): void
    {
        if (Config::inst()->get(ReadOnlyParentExtension::class, 'is_parent_read_only')) {
            $fields->makeFieldReadonly('ParentID');
        }
    }
}
