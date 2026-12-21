<?php

namespace SilverStripe\Admin\Tests\Api\RecordResolverTest;

use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

trait ResolverFixtures
{
    private const DATAOBJECTS = [
        ResolverRecord::class,
        ResolverSubRecord::class,
        ResolverExcludedRecord::class,
        ResolverSecuredRecord::class,
        ResolverOwner::class,
        ResolverOwnedRecord::class,
        ResolverContextRecord::class,
        ResolverSingleton::class,
        ResolverSecuredSingleton::class,
        ResolverVersionedRecord::class,
    ];

    private function serveResolverClasses(): void
    {
        ResolverRecord::$canViewCalls = 0;
        ResolverSecuredRecord::$canViewCalls = 0;
        $module = 'resolver-test';
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => ResolverRecord::class, 'module' => $module, 'name' => 'records', 'exclude' => [ResolverExcludedRecord::class]],
            ['class' => ResolverExcludedRecord::class, 'module' => $module, 'name' => 'excluded-records'],
            ['class' => ResolverSecuredRecord::class, 'module' => $module, 'name' => 'secured-records', 'permission' => 'CMS_ACCESS_CMSMain'],
            ['class' => ResolverOwnedRecord::class, 'module' => $module, 'name' => 'owned-records', 'owner' => 'Owner'],
            ['class' => ResolverContextRecord::class, 'module' => $module, 'name' => 'context-records', 'context_only' => true],
            ['class' => ResolverSingleton::class, 'module' => $module, 'name' => 'singleton', 'singleton' => true, 'record_method' => 'current'],
            ['class' => ResolverSecuredSingleton::class, 'module' => $module, 'name' => 'secured-singleton', 'singleton' => true, 'record_method' => 'current', 'permission' => 'CMS_ACCESS_CMSMain'],
            ['class' => ResolverVersionedRecord::class, 'module' => $module, 'name' => 'versioned-records'],
        ]);
    }

    private function createMember(string $email, string $permissionCode = ''): Member
    {
        $member = Member::create(['Email' => $email]);
        $member->write();
        if ($permissionCode !== '') {
            $group = Group::create(['Title' => 'Group ' . $email]);
            $group->write();
            Permission::grant($group->ID, $permissionCode);
            $group->Members()->add($member);
        }
        return $member;
    }
}
