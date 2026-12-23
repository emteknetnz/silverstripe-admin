<?php

namespace SilverStripe\Admin\Tests\Api\OperationCoreTest;

use SilverStripe\Admin\Api\Operations\CollectionOperationHandler;
use SilverStripe\Admin\Api\Operations\OperationDefinition;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\Member;

class EntryHandler implements CollectionOperationHandler, TestOnly
{
    public function handle(ServedClass $entry, OperationDefinition $definition, array $data, Member $member): array
    {
        OperationOther::create(['Title' => $entry->getAddress()])->write();
        return ['active' => true];
    }
}
