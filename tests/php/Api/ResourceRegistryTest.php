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
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestDefaultCreate;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestDeniedPassword;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestGrandchild;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestHTMLWidget;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestInheritedCan;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestItemHandler;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestListHandler;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestOtherListHandler;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestOtherResourceHandler;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestOwnedPart;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestOwner;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestParent;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestResourceHandler;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTest_Underscored;
use SilverStripe\Admin\Tests\Api\ResourceRegistryTest\RegistryTestUploadHandler;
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
        $this->assertSame(['CMS_ACCESS_CMSMain'], $full->getPermissionCodes());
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
        $this->assertSame([], $minimal->getPermissionCodes());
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
        $this->setServedClasses([['class' => DataObject::class, 'owner' => 'Owner']]);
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

    public function testSubResourceUploadRoleMergesWithAListRole(): void
    {
        $this->setSubResources([
            ['name' => 'versions', 'list' => RegistryTestListHandler::class],
            ['name' => 'versions', 'upload' => RegistryTestUploadHandler::class],
        ]);
        $this->assertEqualsCanonicalizing(
            ['list' => RegistryTestListHandler::class, 'upload' => RegistryTestUploadHandler::class],
            ModuleRouteRegistry::singleton()->getSubResources()['versions']
        );
    }

    public function testSubResourceUploadRoleFilledTwiceStopsTheRegistry(): void
    {
        $this->setSubResources([
            ['name' => 'versions', 'upload' => RegistryTestUploadHandler::class],
            ['name' => 'versions', 'upload' => RegistryTestListHandler::class],
        ]);
        $this->assertLogicExceptionContaining(
            fn() => ModuleRouteRegistry::singleton()->getSubResources(),
            ['versions', RegistryTestUploadHandler::class, RegistryTestListHandler::class]
        );
    }

    public function testRouteWordSubResourceWithOnlyAnUploadRoleStopsTheRegistry(): void
    {
        $this->setSubResources([['name' => 'children', 'upload' => RegistryTestUploadHandler::class]]);
        $this->assertLogicExceptionContaining(
            fn() => ModuleRouteRegistry::singleton()->getSubResources(),
            ['children', RegistryTestUploadHandler::class]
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
        $this->assertSame(['anchors', 'content', 'usage', 'versions'], $names);
        $this->assertSame(['reports/reports', 'session-manager/login-sessions', 'versioned/archive'], array_map(
            fn (array $handler) => $handler['module'] . '/' . $handler['name'],
            ApiController::config()->get('resource_handlers')
        ));
        $registry = ModuleRouteRegistry::singleton();
        $keys = array_keys($registry->getSubResources());
        sort($keys);
        $this->assertSame(['anchors', 'content', 'usage', 'versions'], $keys);
        $this->assertSame(['reports/reports', 'session-manager/login-sessions', 'versioned/archive'], array_keys($registry->getResourceHandlers()));
    }

    public function testServedClassEntryTakesAListOfCodes(): void
    {
        $this->setServedClasses([
            ['class' => RegistryTestCategory::class, 'permission' => ['JIG_CODE_ONE', 'JIG_CODE_TWO']],
            ['class' => RegistryTestHTMLWidget::class, 'permission' => 'JIG_CODE_ONE'],
        ]);
        $registry = ResourceRegistry::singleton();
        $this->assertSame(['JIG_CODE_ONE', 'JIG_CODE_TWO'], $registry->findForClass(RegistryTestCategory::class)->getPermissionCodes());
        $this->assertSame(['JIG_CODE_ONE'], $registry->findForClass(RegistryTestHTMLWidget::class)->getPermissionCodes());
    }

    public static function provideBadServedClassNameStopsTheRegistry(): array
    {
        return [
            'upper case name' => ['entry' => ['name' => 'Things'], 'name' => 'Things'],
            'colon in the name' => ['entry' => ['name' => 'bad:name'], 'name' => 'bad:name'],
            'slash in the name' => ['entry' => ['name' => 'bad/name'], 'name' => 'bad/name'],
            'double hyphen in the name' => ['entry' => ['name' => 'a--b'], 'name' => 'a--b'],
            'trailing hyphen in the name' => ['entry' => ['name' => 'things-'], 'name' => 'things-'],
            'leading hyphen in the name' => ['entry' => ['name' => '-things'], 'name' => '-things'],
            'underscore in the name' => ['entry' => ['name' => 'bad_name'], 'name' => 'bad_name'],
            'underscore in the module' => ['entry' => ['module' => 'Jig_Seg'], 'name' => 'Jig_Seg'],
            'space in the module' => ['entry' => ['module' => 'jig seg'], 'name' => 'jig seg'],
        ];
    }

    #[DataProvider('provideBadServedClassNameStopsTheRegistry')]
    public function testBadServedClassNameStopsTheRegistry(array $entry, string $name): void
    {
        $this->setServedClasses([['class' => RegistryTestCategory::class] + $entry]);
        $this->assertLogicExceptionContaining(
            fn() => ResourceRegistry::singleton()->getServedClasses(),
            [RegistryTestCategory::class, $name]
        );
    }

    public function testDerivedResourceNameOutsideTheFormatStopsTheRegistry(): void
    {
        $this->setServedClasses([['class' => RegistryTest_Underscored::class]]);
        $this->assertLogicExceptionContaining(
            fn() => ResourceRegistry::singleton()->getServedClasses(),
            [RegistryTest_Underscored::class, 'registry-test_underscoreds']
        );
    }

    public static function provideBadSubResourceNameStopsTheRegistry(): array
    {
        return [
            'upper case' => ['name' => 'Versions'],
            'underscore' => ['name' => 'ver_sions'],
            'colon' => ['name' => 'ver:sions'],
            'trailing hyphen' => ['name' => 'versions-'],
        ];
    }

    #[DataProvider('provideBadSubResourceNameStopsTheRegistry')]
    public function testBadSubResourceNameStopsTheRegistry(string $name): void
    {
        $this->setSubResources([['name' => $name, 'list' => RegistryTestListHandler::class]]);
        $this->assertLogicExceptionContaining(
            fn() => ModuleRouteRegistry::singleton()->getSubResources(),
            [$name, RegistryTestListHandler::class]
        );
    }

    public static function provideBadResourceHandlerNameStopsTheRegistry(): array
    {
        return [
            'underscore in the module' => ['module' => 'jig_seg', 'name' => 'widgets', 'bad' => 'jig_seg'],
            'upper case name' => ['module' => 'jig-seg', 'name' => 'Widgets', 'bad' => 'Widgets'],
            'colon in the name' => ['module' => 'jig-seg', 'name' => 'wid:gets', 'bad' => 'wid:gets'],
        ];
    }

    #[DataProvider('provideBadResourceHandlerNameStopsTheRegistry')]
    public function testBadResourceHandlerNameStopsTheRegistry(string $module, string $name, string $bad): void
    {
        $this->setServedClasses([]);
        $this->setResourceHandlers([['module' => $module, 'name' => $name, 'handler' => RegistryTestResourceHandler::class]]);
        $this->assertLogicExceptionContaining(
            fn() => ModuleRouteRegistry::singleton()->getResourceHandlers(),
            [$bad, RegistryTestResourceHandler::class]
        );
    }

    public function testNamesInTheFormatLoadInBothRegistries(): void
    {
        $this->setServedClasses([['class' => RegistryTestCategory::class, 'module' => 'seg2', 'name' => 'jig-2-things']]);
        $this->setSubResources([['name' => 'usage-2', 'list' => RegistryTestListHandler::class]]);
        $this->setResourceHandlers([['module' => 'jig-seg', 'name' => 'w1-x', 'handler' => RegistryTestResourceHandler::class]]);
        $this->assertSame(['seg2/jig-2-things'], array_keys(ResourceRegistry::singleton()->getServedClasses()));
        $this->assertSame(['usage-2'], array_keys(ModuleRouteRegistry::singleton()->getSubResources()));
        $this->assertSame(['jig-seg/w1-x'], array_keys(ModuleRouteRegistry::singleton()->getResourceHandlers()));
    }

    /**
     * @useDatabase
     */
    public function testServedClassWithDefaultCanMethodsLoadsAndFailsClosed(): void
    {
        $this->setServedClasses([['class' => RegistryTestInheritedCan::class]]);
        $editor = $this->createMemberWithPermission('CMS_ACCESS_CMSMain');
        $admin = $this->createMemberWithPermission('ADMIN');
        $record = RegistryTestInheritedCan::create(['Title' => 'One']);
        $registry = ResourceRegistry::singleton();
        $this->assertCount(1, $registry->getServedClasses());
        $this->assertSame(RegistryTestInheritedCan::class, $registry->findForClass(RegistryTestInheritedCan::class)->getClassName());
        $this->assertFalse($record->canView($editor));
        $this->assertFalse($record->canEdit($editor));
        $this->assertFalse($record->canDelete($editor));
        $this->assertTrue($record->canView($admin));
        $this->assertTrue($record->canEdit($admin));
        $this->assertTrue($record->canDelete($admin));
    }

    public function testDefaultCanCreateLoads(): void
    {
        $this->setServedClasses([['class' => RegistryTestDefaultCreate::class]]);
        $registry = ResourceRegistry::singleton();
        $this->assertSame(['admin/registry-test-default-creates'], array_keys($registry->getServedClasses()));
        $this->assertSame(RegistryTestDefaultCreate::class, $registry->findForClass(RegistryTestDefaultCreate::class)->getClassName());
    }

    public function testOwnerEntryWithDefaultsLoads(): void
    {
        $this->setServedClasses([
            ['class' => RegistryTestOwner::class],
            ['class' => RegistryTestOwnedPart::class, 'owner' => 'Owner'],
        ]);
        $registry = ResourceRegistry::singleton();
        $this->assertSame(
            ['admin/registry-test-owned-parts', 'admin/registry-test-owners'],
            $this->sortedKeys($registry->getServedClasses())
        );
        $this->assertSame('Owner', $registry->findForClass(RegistryTestOwnedPart::class)->getOwnerRelation());
    }

    public function testTheRealRegistryLoads(): void
    {
        $served = ResourceRegistry::singleton()->getServedClasses();
        foreach (['framework/members', 'framework/groups', 'framework/permission-roles', 'cms/pages', 'assets/files', 'siteconfig/site-config'] as $address) {
            $this->assertArrayHasKey($address, $served);
        }
    }
}
