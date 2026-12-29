<?php

namespace SilverStripe\Admin\Tests\Api\SchemaFormBuildTest;

use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Forms\FieldList;
use SilverStripe\Security\Member;

class ParentRuleExtension extends Extension implements TestOnly
{
    private static array $rules = [];

    protected function updateApiFormFields(FieldList $fields, Member $member, string $variant): void
    {
        $rule = Config::inst()->get(ParentRuleExtension::class, 'rules')[$variant] ?? null;
        if ($rule === 'readonly') {
            $fields->makeFieldReadonly('ParentID');
        }
        if ($rule === 'disabled') {
            $fields->dataFieldByName('ParentID')?->setDisabled(true);
        }
    }
}
