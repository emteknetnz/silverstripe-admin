<?php

namespace SilverStripe\Admin\Tests\Api\OperationCoreTest;

use RuntimeException;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\Api\Operations\OperationDefinition;
use SilverStripe\Admin\Api\Operations\CollectionOperationHandler;
use SilverStripe\Security\Member;

class TallyFailHandler implements CollectionOperationHandler
{
    public function handle(ServedClass $entry, OperationDefinition $definition, array $data, Member $member): array
    {
        OperationOther::create(['Title' => 'Tallied'])->write();
        throw new RuntimeException('Secret detail 42');
    }
}
