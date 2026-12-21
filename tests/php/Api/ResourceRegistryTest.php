<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\ApiToken;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\ModuleRouteRegistry;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestCategory;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestChild;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestDeniedPassword;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestGrandchild;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestHTMLWidget;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestItemHandler;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestListHandler;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestOtherListHandler;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestOtherResourceHandler;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestParent;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestResourceHandler;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\LoginAttempt;
use SilverStripe\Security\Member;
use SilverStripe\Security\MemberPassword;
use SilverStripe\Security\RememberLoginHash;
use SilverStripe\SessionManager\Models\LoginSession;

class ResourceRegistryTest extends SapphireTest
{
    protected $usesDatabase = false;

    private function setServedClasses(array $entries): void
    {
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $entries);
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', []);
    }

    private function setSubResources(array $entries): void
    {
        Config::modify()->set(ApiController::class, 'sub_resources', $entries);
    }

    private function setResourceHandlers(array $entries): void
    {
        Config::modify()->set(ApiController::class, 'resource_handlers', $entries);
    }

    /**
     * @param string[] $parts
     */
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

    private function sortedKeys(array $data): array
    {
        $keys = array_keys($data);
        sort($keys);
        return $keys;
    }

    public static function provideDefaultAddress(): array
    {
        return [
            'member' => [
                'className' => Member::class,
                'module' => 'framework',
                'name' => 'members',
            ],
            'group' => [
                'className' => 'SilverStripe\Security\Group',
                'module' => 'framework',
                'name' => 'groups',
            ],
            'permission role' => [
                'className' => 'SilverStripe\Security\PermissionRole',
                'module' => 'framework',
                'name' => 'permission-roles',
            ],
            'site config' => [
                'className' => 'SilverStripe\SiteConfig\SiteConfig',
                'module' => 'siteconfig',
                'name' => 'site-configs',
            ],
            'file' => [
                'className' => 'SilverStripe\Assets\File',
                'module' => 'assets',
                'name' => 'files',
            ],
            'test category' => [
                'className' => RegistryTestCategory::class,
                'module' => 'admin',
                'name' => 'registry-test-categories',
            ],
            'test class with an acronym' => [
                'className' => RegistryTestHTMLWidget::class,
                'module' => 'admin',
                'name' => 'registry-test-html-widgets',
            ],
        ];
    }

    #[DataProvider('provideDefaultAddress')]
    public function testDefaultAddress(string $className, string $module, string $name): void
    {
        $this->setServedClasses([['class' => $className]]);
        $entries = ResourceRegistry::singleton()->getServedClasses();
        $this->assertSame(["$module/$name"], array_keys($entries));
        $entry = $entries["$module/$name"];
        $this->assertSame($module, $entry->getModule());
        $this->assertSame($name, $entry->getResourceName());
        $this->assertSame("$module/$name", $entry->getAddress());
        $this->assertSame($className, $entry->getClassName());
    }

    public function testNameAndModuleOverrideTheDefaults(): void
    {
        $this->setServedClasses([['class' => RegistryTestCategory::class, 'name' => 'things', 'module' => 'jig-seg']]);
        $registry = ResourceRegistry::singleton();
        $entries = $registry->getServedClasses();
        $this->assertSame(['jig-seg/things'], array_keys($entries));
        $entry = $registry->findByAddress('jig-seg', 'things');
        $this->assertSame($entries['jig-seg/things'], $entry);
        $this->assertSame('jig-seg', $entry->getModule());
        $this->assertSame('things', $entry->getResourceName());
        $this->assertNull($registry->findByAddress('admin', 'registry-test-categories'));
        $this->assertNull($registry->findByAddress('jig-seg', 'nope'));
    }

    public function testEntryExposesItsKeys(): void
    {
        $this->setServedClasses([
            [
                'class' => RegistryTestParent::class,
                'exclude' => [RegistryTestChild::class],
                'permission' => 'CMS_ACCESS_CMSMain',
                'owner' => 'Owner',
                'context_only' => true,
                'singleton' => true,
                'record_method' => 'current',
                'list_fields' => ['Code'],
                'variants' => ['settings' => ['method' => 'getSettingsFields']],
            ],
            ['class' => RegistryTestCategory::class],
        ]);
        $registry = ResourceRegistry::singleton();
        $full = $registry->findForClass(RegistryTestParent::class);
        $this->assertSame('CMS_ACCESS_CMSMain', $full->getPermissionCode());
        $this->assertSame('Owner', $full->getOwnerRelation());
        $this->assertTrue($full->isContextOnly());
        $this->assertTrue($full->isSingleton());
        $record = $full->getSingletonRecord();
        $this->assertInstanceOf(RegistryTestParent::class, $record);
        $this->assertSame('jig-singleton', $record->Title);
        $this->assertSame(['Code'], $full->getListFields());
        $this->assertSame(['settings' => ['method' => 'getSettingsFields']], $full->getVariants());
        $this->assertSame(['method' => 'getSettingsFields'], $full->getVariant('settings'));
        $this->assertNull($full->getVariant('nope'));
        $minimal = $registry->findForClass(RegistryTestCategory::class);
        $this->assertSame('', $minimal->getPermissionCode());
        $this->assertSame('', $minimal->getOwnerRelation());
        $this->assertFalse($minimal->isContextOnly());
        $this->assertFalse($minimal->isSingleton());
        $this->assertSame([], $minimal->getVariants());
        $this->assertSame(array_keys(RegistryTestCategory::singleton()->summaryFields()), $minimal->getListFields());
    }

    public function testListFieldsDefaultToSummaryFields(): void
    {
        $this->setServedClasses([['class' => RegistryTestParent::class]]);
        $entry = ResourceRegistry::singleton()->findForClass(RegistryTestParent::class);
        $this->assertSame(['Title', 'Code'], $entry->getListFields());
    }

    public function testEntryServesItsClassAndEverySubclass(): void
    {
        $this->setServedClasses([['class' => RegistryTestParent::class]]);
        $registry = ResourceRegistry::singleton();
        $parent = $registry->findForClass(RegistryTestParent::class);
        $this->assertSame('admin/registry-test-parents', $parent->getAddress());
        $this->assertSame($parent, $registry->findForClass(RegistryTestChild::class));
        $this->assertSame($parent, $registry->findForClass(RegistryTestGrandchild::class));
        $this->assertNull($registry->findForClass(RegistryTestCategory::class));
        $this->assertNull($registry->findForClass(Member::class));
        $this->assertTrue($parent->isServedClassName(RegistryTestGrandchild::class));
        $this->assertFalse($parent->isServedClassName(RegistryTestCategory::class));
    }

    public static function provideExcludeHandsASubclassToAnotherEntry(): array
    {
        $parent = ['class' => RegistryTestParent::class, 'exclude' => [RegistryTestChild::class]];
        $child = ['class' => RegistryTestChild::class];
        return [
            'parent first' => ['entries' => [$parent, $child]],
            'child first' => ['entries' => [$child, $parent]],
        ];
    }

    #[DataProvider('provideExcludeHandsASubclassToAnotherEntry')]
    public function testExcludeHandsASubclassToAnotherEntry(array $entries): void
    {
        $this->setServedClasses($entries);
        $registry = ResourceRegistry::singleton();
        $this->assertSame(RegistryTestChild::class, $registry->findForClass(RegistryTestChild::class)->getClassName());
        $this->assertSame(RegistryTestChild::class, $registry->findForClass(RegistryTestGrandchild::class)->getClassName());
        $parent = $registry->findForClass(RegistryTestParent::class);
        $this->assertSame(RegistryTestParent::class, $parent->getClassName());
        $this->assertFalse($parent->isServedClassName(RegistryTestGrandchild::class));
        $this->assertCount(2, $registry->getServedClasses());
    }

    public function testExcludedSubclassWithNoEntryIsNotServed(): void
    {
        $this->setServedClasses([['class' => RegistryTestParent::class, 'exclude' => [RegistryTestChild::class]]]);
        $registry = ResourceRegistry::singleton();
        $this->assertNull($registry->findForClass(RegistryTestChild::class));
        $this->assertNull($registry->findForClass(RegistryTestGrandchild::class));
        $this->assertNotNull($registry->findForClass(RegistryTestParent::class));
    }

    public static function provideClassReachableThroughTwoEntriesStopsTheRegistry(): array
    {
        $parent = ['class' => RegistryTestParent::class];
        $child = ['class' => RegistryTestChild::class];
        return [
            'subclass without exclude, parent first' => [
                'entries' => [$parent, $child],
                'names' => [RegistryTestParent::class, RegistryTestChild::class],
            ],
            'subclass without exclude, child first' => [
                'entries' => [$child, $parent],
                'names' => [RegistryTestParent::class, RegistryTestChild::class],
            ],
            'same class twice' => [
                'entries' => [
                    ['class' => RegistryTestCategory::class, 'name' => 'one'],
                    ['class' => RegistryTestCategory::class, 'name' => 'two'],
                ],
                'names' => [RegistryTestCategory::class],
            ],
        ];
    }

    #[DataProvider('provideClassReachableThroughTwoEntriesStopsTheRegistry')]
    public function testClassReachableThroughTwoEntriesStopsTheRegistry(array $entries, array $names): void
    {
        $this->setServedClasses($entries);
        $this->assertLogicExceptionContaining(fn() => ResourceRegistry::singleton()->getServedClasses(), $names);
    }

    public function testNameUsedTwiceInOneSegmentStopsTheRegistry(): void
    {
        $this->setServedClasses([
            ['class' => RegistryTestCategory::class, 'name' => 'things'],
            ['class' => RegistryTestHTMLWidget::class, 'name' => 'things'],
        ]);
        $this->assertLogicExceptionContaining(
            fn() => ResourceRegistry::singleton()->getServedClasses(),
            [RegistryTestCategory::class, RegistryTestHTMLWidget::class, 'admin/things']
        );
    }

    public function testSameNameInTwoSegmentsDoesNotClash(): void
    {
        $this->setServedClasses([
            ['class' => RegistryTestCategory::class, 'name' => 'members'],
            ['class' => Member::class],
        ]);
        $keys = $this->sortedKeys(ResourceRegistry::singleton()->getServedClasses());
        $this->assertSame(['admin/members', 'framework/members'], $keys);
    }

    public function testTwoModulesDeclaringOneSegmentStopTheRegistry(): void
    {
        $this->setServedClasses([
            ['class' => RegistryTestCategory::class, 'module' => 'framework'],
            ['class' => Member::class],
        ]);
        $this->assertLogicExceptionContaining(
            fn() => ResourceRegistry::singleton()->getServedClasses(),
            ['silverstripe/admin', 'silverstripe/framework', 'framework']
        );
    }

    public function testTwoClassesOfOneModuleShareASegment(): void
    {
        $this->setServedClasses([
            ['class' => RegistryTestCategory::class],
            ['class' => RegistryTestHTMLWidget::class],
        ]);
        $this->assertCount(2, ResourceRegistry::singleton()->getServedClasses());
    }

    public function testDeniedClassesAreFixed(): void
    {
        $this->assertEqualsCanonicalizing(
            [
                'SilverStripe\Security\MemberPassword',
                'SilverStripe\Security\LoginAttempt',
                'SilverStripe\Security\RememberLoginHash',
                'SilverStripe\SessionManager\Models\LoginSession',
                'SilverStripe\MFA\Model\RegisteredMethod',
                'SilverStripe\Admin\Api\ApiToken',
            ],
            ResourceRegistry::DENIED_CLASSES
        );
    }

    public static function provideDeniedEntryStopsTheRegistry(): array
    {
        return [
            'member password' => ['className' => 'SilverStripe\Security\MemberPassword'],
            'login attempt' => ['className' => 'SilverStripe\Security\LoginAttempt'],
            'remember login hash' => ['className' => 'SilverStripe\Security\RememberLoginHash'],
            'login session' => ['className' => 'SilverStripe\SessionManager\Models\LoginSession'],
            'api token' => ['className' => 'SilverStripe\Admin\Api\ApiToken'],
            'subclass of a denied class' => ['className' => RegistryTestDeniedPassword::class],
        ];
    }

    #[DataProvider('provideDeniedEntryStopsTheRegistry')]
    public function testDeniedEntryStopsTheRegistry(string $className): void
    {
        $this->setServedClasses([['class' => $className]]);
        $this->assertLogicExceptionContaining(fn() => ResourceRegistry::singleton()->getServedClasses(), [$className]);
    }

    public function testAncestorEntryNeverServesADeniedClass(): void
    {
        $this->setServedClasses([['class' => DataObject::class]]);
        $registry = ResourceRegistry::singleton();
        $denied = [
            MemberPassword::class,
            LoginAttempt::class,
            RememberLoginHash::class,
            LoginSession::class,
            ApiToken::class,
            RegistryTestDeniedPassword::class,
        ];
        foreach ($denied as $className) {
            $this->assertNull($registry->findForClass($className));
        }
        $member = $registry->findForClass(Member::class);
        $this->assertNotNull($member);
        $this->assertSame(DataObject::class, $member->getClassName());
        $this->assertFalse($member->isServedClassName(MemberPassword::class));
        $this->assertTrue($member->isServedClassName(Member::class));
        $this->assertNotEmpty($registry->getServedClasses());
    }

    public function testSubResourceEntriesOfOneNameMerge(): void
    {
        $this->setSubResources([
            ['name' => 'versions', 'list' => RegistryTestListHandler::class],
            ['name' => 'versions', 'item' => RegistryTestItemHandler::class],
            ['name' => 'usage', 'list' => RegistryTestOtherListHandler::class, 'item' => RegistryTestItemHandler::class],
        ]);
        $subResources = ModuleRouteRegistry::singleton()->getSubResources();
        $this->assertSame(['usage', 'versions'], $this->sortedKeys($subResources));
        $this->assertEqualsCanonicalizing(
            ['list' => RegistryTestListHandler::class, 'item' => RegistryTestItemHandler::class],
            $subResources['versions']
        );
        $this->assertEqualsCanonicalizing(
            ['list' => RegistryTestOtherListHandler::class, 'item' => RegistryTestItemHandler::class],
            $subResources['usage']
        );
    }

    public function testSubResourceRoleFilledTwiceStopsTheRegistry(): void
    {
        $this->setSubResources([
            ['name' => 'versions', 'list' => RegistryTestListHandler::class],
            ['name' => 'versions', 'list' => RegistryTestOtherListHandler::class],
        ]);
        $this->assertLogicExceptionContaining(
            fn() => ModuleRouteRegistry::singleton()->getSubResources(),
            ['versions', RegistryTestListHandler::class, RegistryTestOtherListHandler::class]
        );
    }

    public static function provideRouteWordSubResourceStopsTheRegistry(): array
    {
        return [
            'schema' => ['name' => 'schema'],
            'children' => ['name' => 'children'],
            'new' => ['name' => 'new'],
            'types' => ['name' => 'types'],
            'archive' => ['name' => 'archive'],
        ];
    }

    #[DataProvider('provideRouteWordSubResourceStopsTheRegistry')]
    public function testRouteWordSubResourceStopsTheRegistry(string $name): void
    {
        $this->setSubResources([['name' => $name, 'list' => RegistryTestListHandler::class]]);
        $this->assertLogicExceptionContaining(
            fn() => ModuleRouteRegistry::singleton()->getSubResources(),
            [$name, RegistryTestListHandler::class]
        );
    }

    public function testResourceHandlersLoadAndAnswerLookups(): void
    {
        $this->setServedClasses([]);
        $this->setResourceHandlers([
            ['module' => 'admin', 'name' => 'jig-widgets', 'handler' => RegistryTestResourceHandler::class],
            ['module' => 'jig-seg', 'name' => 'jig-widgets', 'handler' => RegistryTestOtherResourceHandler::class],
        ]);
        $registry = ModuleRouteRegistry::singleton();
        $this->assertSame(
            [
                'admin/jig-widgets' => RegistryTestResourceHandler::class,
                'jig-seg/jig-widgets' => RegistryTestOtherResourceHandler::class,
            ],
            $registry->getResourceHandlers()
        );
        $this->assertSame(RegistryTestResourceHandler::class, $registry->findResourceHandler('admin', 'jig-widgets'));
        $this->assertNull($registry->findResourceHandler('admin', 'nope'));
    }

    public function testResourceHandlerPairRegisteredTwiceStopsTheRegistry(): void
    {
        $this->setServedClasses([]);
        $this->setResourceHandlers([
            ['module' => 'admin', 'name' => 'jig-widgets', 'handler' => RegistryTestResourceHandler::class],
            ['module' => 'admin', 'name' => 'jig-widgets', 'handler' => RegistryTestOtherResourceHandler::class],
        ]);
        $this->assertLogicExceptionContaining(
            fn() => ModuleRouteRegistry::singleton()->getResourceHandlers(),
            ['admin/jig-widgets', RegistryTestResourceHandler::class, RegistryTestOtherResourceHandler::class]
        );
    }

    public function testResourceHandlerOnAServedAddressStopsTheRegistry(): void
    {
        $this->setServedClasses([['class' => RegistryTestCategory::class, 'name' => 'jig-widgets']]);
        $this->setResourceHandlers([
            ['module' => 'admin', 'name' => 'jig-widgets', 'handler' => RegistryTestResourceHandler::class],
        ]);
        $this->assertLogicExceptionContaining(
            fn() => ModuleRouteRegistry::singleton()->getResourceHandlers(),
            ['admin/jig-widgets', RegistryTestResourceHandler::class, RegistryTestCategory::class]
        );
    }

    public static function provideReservedNameStopsTheServedClassRegistry(): array
    {
        return [
            'menu in admin' => [
                'entry' => ['class' => RegistryTestCategory::class, 'name' => 'menu'],
                'name' => 'menu',
            ],
            'forms in admin' => [
                'entry' => ['class' => RegistryTestCategory::class, 'name' => 'forms'],
                'name' => 'forms',
            ],
            'sudo-mode in framework' => [
                'entry' => ['class' => Member::class, 'name' => 'sudo-mode'],
                'name' => 'sudo-mode',
            ],
            'tokens in framework' => [
                'entry' => ['class' => Member::class, 'name' => 'tokens'],
                'name' => 'tokens',
            ],
        ];
    }

    #[DataProvider('provideReservedNameStopsTheServedClassRegistry')]
    public function testReservedNameStopsTheServedClassRegistry(array $entry, string $name): void
    {
        $this->setServedClasses([$entry]);
        $this->assertLogicExceptionContaining(fn() => ResourceRegistry::singleton()->getServedClasses(), [$name]);
    }

    public static function provideReservedNameStopsTheResourceHandlerRegistry(): array
    {
        return [
            'menu in admin' => ['module' => 'admin', 'name' => 'menu'],
            'forms in admin' => ['module' => 'admin', 'name' => 'forms'],
            'sudo-mode in framework' => ['module' => 'framework', 'name' => 'sudo-mode'],
            'tokens in framework' => ['module' => 'framework', 'name' => 'tokens'],
        ];
    }

    #[DataProvider('provideReservedNameStopsTheResourceHandlerRegistry')]
    public function testReservedNameStopsTheResourceHandlerRegistry(string $module, string $name): void
    {
        $this->setServedClasses([]);
        $this->setResourceHandlers([['module' => $module, 'name' => $name, 'handler' => RegistryTestResourceHandler::class]]);
        $this->assertLogicExceptionContaining(
            fn() => ModuleRouteRegistry::singleton()->getResourceHandlers(),
            ["$module/$name"]
        );
    }

    public function testReservedNameIsFreeOutsideItsSegment(): void
    {
        $this->setServedClasses([
            ['class' => Member::class, 'name' => 'menu'],
            ['class' => RegistryTestCategory::class, 'name' => 'sudo-mode'],
        ]);
        $this->setResourceHandlers([
            ['module' => 'jig-seg', 'name' => 'forms', 'handler' => RegistryTestResourceHandler::class],
        ]);
        $this->assertSame(
            ['admin/sudo-mode', 'framework/menu'],
            $this->sortedKeys(ResourceRegistry::singleton()->getServedClasses())
        );
        $this->assertSame(['jig-seg/forms'], array_keys(ModuleRouteRegistry::singleton()->getResourceHandlers()));
    }

    public function testSlotListsAreEmptyByDefault(): void
    {
        $names = array_column(ApiController::config()->get('sub_resources'), 'name');
        sort($names);
        $this->assertSame(['anchors', 'usage', 'versions'], $names);
        $this->assertSame(['reports/reports', 'session-manager/login-sessions', 'versioned/archive'], array_map(
            fn (array $handler) => $handler['module'] . '/' . $handler['name'],
            ApiController::config()->get('resource_handlers')
        ));
        $registry = ModuleRouteRegistry::singleton();
        $keys = array_keys($registry->getSubResources());
        sort($keys);
        $this->assertSame(['anchors', 'usage', 'versions'], $keys);
        $this->assertSame(['reports/reports', 'session-manager/login-sessions', 'versioned/archive'], array_keys($registry->getResourceHandlers()));
    }
}
