<?php

namespace SilverStripe\Admin\Tests\Api\OperationCoreTest;

use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\Api\Operations\OperationDefinition;
use SilverStripe\Admin\Api\Operations\CollectionOperationHandler;
use SilverStripe\Security\Member;

class TallyHandler implements CollectionOperationHandler
{
    public function handle(ServedClass $entry, OperationDefinition $definition, array $data, Member $member): array
    {
        OperationOther::create(['Title' => $definition->getName() . ':' . $member->Email . ':' . ($data['note'] ?? '')])->write();
        return ['active' => true];
    }
}
