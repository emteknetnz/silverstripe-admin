<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\SecurityAdmin;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\GenericTestAdmin;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\GenericTestCategory;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\GenericTestClashAdmin;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\GenericTestDefaultCodeAdmin;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\GenericTestGadget;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\GenericTestMultiCodeAdmin;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\GenericTestSubAdmin;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\GenericTestSubOnlyModel;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\GenericTestTool;
use SilverStripe\Admin\Tests\Api\GenericModelAdminTest\Other\GenericTestGadget as OtherGenericTestGadget;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\PermissionRole;

class GenericModelAdminTest extends SapphireTest
{
    protected $usesDatabase = false;

    private function setConfig(array $servedClasses, array $modelAdmins): void
    {
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $servedClasses);
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', $modelAdmins);
    }

    private function sortedKeys(array $data): array
    {
        $keys = array_keys($data);
        sort($keys);
        return $keys;
    }

    private function assertLogicExceptionContaining(callable $action, array $parts): void
    {
        try {
            $action();
        } catch (LogicException $e) {
            foreach ($parts as $part) {
                $this->assertStringContainsString($part, $e->getMessage());
            }
            return;
        }
        $this->fail('Expected a LogicException');
    }

    public function testManagedModelBecomesAResourceNamedFromItsClassInItsSegmentWithTheSectionCode(): void
    {
        $this->setConfig([], [GenericTestAdmin::class]);
        $served = ResourceRegistry::singleton()->getServedClasses();
        $this->assertSame(['admin/generic-test-categories', 'admin/generic-test-gadgets'], $this->sortedKeys($served));
        $gadget = $served['admin/generic-test-gadgets'];
        $this->assertSame(GenericTestGadget::class, $gadget->getClassName());
        $this->assertSame('admin', $gadget->getModule());
        $this->assertSame('generic-test-gadgets', $gadget->getResourceName());
        $this->assertSame('CMS_ACCESS_GenericTestAdmin', $gadget->getPermissionCode());
        $this->assertSame('', $gadget->getOwnerRelation());
        $category = $served['admin/generic-test-categories'];
        $this->assertSame(GenericTestCategory::class, $category->getClassName());
        $this->assertSame('CMS_ACCESS_GenericTestAdmin', $category->getPermissionCode());
    }

    public function testSegmentIsTheModuleThatDefinesTheClassAndTheCodeIsTheFirstOfSeveral(): void
    {
        $this->setConfig([], [GenericTestMultiCodeAdmin::class]);
        $served = ResourceRegistry::singleton()->getServedClasses();
        $this->assertSame(['framework/permission-roles'], $this->sortedKeys($served));
        $this->assertSame(PermissionRole::class, $served['framework/permission-roles']->getClassName());
        $this->assertSame('GENERIC_TEST_FIRST', $served['framework/permission-roles']->getPermissionCode());
    }

    public function testAdminWithNoDeclaredCodeGivesTheDefaultCode(): void
    {
        $this->setConfig([], [GenericTestDefaultCodeAdmin::class]);
        $served = ResourceRegistry::singleton()->getServedClasses();
        $this->assertSame(['admin/generic-test-tools'], $this->sortedKeys($served));
        $this->assertSame('CMS_ACCESS_' . GenericTestDefaultCodeAdmin::class, $served['admin/generic-test-tools']->getPermissionCode());
    }

    public function testServedClassesEntryForTheSameClassWins(): void
    {
        $this->setConfig(
            [['class' => GenericTestGadget::class, 'name' => 'things', 'permission' => 'SERVED_CODE']],
            [GenericTestAdmin::class]
        );
        $registry = ResourceRegistry::singleton();
        $this->assertSame(['admin/generic-test-categories', 'admin/things'], $this->sortedKeys($registry->getServedClasses()));
        $entry = $registry->findForClass(GenericTestGadget::class);
        $this->assertSame('admin/things', $entry->getAddress());
        $this->assertSame('SERVED_CODE', $entry->getPermissionCode());
    }

    public function testTwoGenericResourcesWithOneNameInOneSegmentStopTheRegistry(): void
    {
        $this->setConfig([], [GenericTestAdmin::class, GenericTestClashAdmin::class]);
        $this->assertLogicExceptionContaining(
            fn () => ResourceRegistry::singleton()->getServedClasses(),
            [GenericTestGadget::class, OtherGenericTestGadget::class]
        );
    }

    public function testGenericResourceWithTheNameOfAnotherClassServedClassesEntryStopsTheRegistry(): void
    {
        $this->setConfig(
            [['class' => GenericTestTool::class, 'name' => 'generic-test-gadgets']],
            [GenericTestAdmin::class]
        );
        $this->assertLogicExceptionContaining(
            fn () => ResourceRegistry::singleton()->getServedClasses(),
            [GenericTestTool::class, GenericTestGadget::class]
        );
    }

    public function testSubclassOfAListedAdminIsNotServedBecauseItsParentIs(): void
    {
        $this->setConfig([], [GenericTestAdmin::class]);
        $registry = ResourceRegistry::singleton();
        $this->assertNotContains('admin/generic-test-sub-only-models', $this->sortedKeys($registry->getServedClasses()));
        $this->assertNull($registry->findForClass(GenericTestSubOnlyModel::class));
        $this->setConfig([], [GenericTestSubAdmin::class]);
        $served = $registry->getServedClasses();
        $this->assertContains('admin/generic-test-sub-only-models', $this->sortedKeys($served));
        $this->assertSame('CMS_ACCESS_GenericTestAdmin', $served['admin/generic-test-sub-only-models']->getPermissionCode());
    }

    public function testChangeToServedModelAdminsTakesEffectOnTheNextRead(): void
    {
        $this->setConfig([], []);
        $registry = ResourceRegistry::singleton();
        $this->assertSame([], $this->sortedKeys($registry->getServedClasses()));
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', [GenericTestAdmin::class]);
        $this->assertSame(['admin/generic-test-categories', 'admin/generic-test-gadgets'], $this->sortedKeys($registry->getServedClasses()));
    }

    public function testTheRealConfigGainsNoAddressFromTheGenericRule(): void
    {
        $registry = ResourceRegistry::singleton();
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', [SecurityAdmin::class]);
        $real = $this->sortedKeys($registry->getServedClasses());
        foreach ([Member::class, Group::class, PermissionRole::class] as $className) {
            $this->assertSame('', $registry->findForClass($className)->getPermissionCode());
        }
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', []);
        $this->assertSame($real, $this->sortedKeys($registry->getServedClasses()));
    }
}
