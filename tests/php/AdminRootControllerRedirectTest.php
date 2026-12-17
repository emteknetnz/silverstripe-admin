<?php

namespace SilverStripe\Admin\Tests;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Tests\AdminRootControllerRedirectTest\RedirectTestAdmin;
use SilverStripe\Admin\Tests\AdminRootControllerRedirectTest\RedirectTestDoohickey;
use SilverStripe\Admin\Tests\AdminRootControllerRedirectTest\RedirectTestGizmo;
use SilverStripe\Admin\Tests\AdminRootControllerRedirectTest\RedirectTestWidget;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\FunctionalTest;
use Throwable;

class AdminRootControllerRedirectTest extends FunctionalTest
{
    protected $usesDatabase = true;

    protected $autoFollowRedirection = false;

    protected static $extra_dataobjects = [
        RedirectTestWidget::class,
        RedirectTestGizmo::class,
        RedirectTestDoohickey::class,
    ];

    private const SHELL_MARKER = 'id="ss-boot"';

    private const WIDGET_TAB = 'SilverStripe-Admin-Tests-AdminRootControllerRedirectTest-RedirectTestWidget';

    private const GIZMO_TAB = 'SilverStripe-Admin-Tests-AdminRootControllerRedirectTest-RedirectTestGizmo';

    private const DOOHICKEY_TAB = 'SilverStripe-Admin-Tests-AdminRootControllerRedirectTest-RedirectTestDoohickey';

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', [RedirectTestAdmin::class]);
    }

    private function assertRedirectsTo(string $expected, string $path): void
    {
        $response = $this->get($path);
        $this->assertSame(302, $response->getStatusCode());
        $location = (string) $response->getHeader('Location');
        $this->assertStringEndsWith($expected, $location);
        $this->assertStringNotContainsString('?', $location);
    }

    private function assertNotRedirected(string $path): void
    {
        $response = $this->get($path);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringContainsString(self::SHELL_MARKER, $response->getBody());
    }

    public static function provideShowLinksRedirect(): array
    {
        return [
            'edit' => [
                'path' => 'admin/pages/edit/show/5',
                'expected' => '/admin/pages/edit/5',
            ],
            'settings' => [
                'path' => 'admin/pages/settings/show/5',
                'expected' => '/admin/pages/settings/5',
            ],
            'history' => [
                'path' => 'admin/pages/history/show/5',
                'expected' => '/admin/pages/history/5',
            ],
        ];
    }

    #[DataProvider('provideShowLinksRedirect')]
    public function testShowLinksRedirect(string $path, string $expected): void
    {
        $this->logInWithPermission('ADMIN');
        $this->assertRedirectsTo($expected, $path);
    }

    public function testShowLinkQueryStringIsDropped(): void
    {
        $this->logInWithPermission('ADMIN');
        $this->assertRedirectsTo('/admin/pages/edit/12', 'admin/pages/edit/show/12?locale=en_NZ&foo=bar');
    }

    public static function provideAddLinkRedirects(): array
    {
        return [
            'parent id' => [
                'path' => 'admin/pages/add?ParentID=7',
                'expected' => '/admin/pages/add/7',
            ],
            'parent id and page type' => [
                'path' => 'admin/pages/add?ParentID=7&PageType=Page',
                'expected' => '/admin/pages/add/7',
            ],
            'no parent id' => [
                'path' => 'admin/pages/add',
                'expected' => '/admin/pages/add/0',
            ],
        ];
    }

    #[DataProvider('provideAddLinkRedirects')]
    public function testAddLinkRedirects(string $path, string $expected): void
    {
        $this->logInWithPermission('ADMIN');
        $this->assertRedirectsTo($expected, $path);
    }

    public function testLoggedOutRequestRedirectsToNewUrl(): void
    {
        $this->logOut();
        $response = $this->get('admin/pages/edit/show/1');
        $this->assertSame(302, $response->getStatusCode());
        $location = (string) $response->getHeader('Location');
        $this->assertStringEndsWith('/admin/pages/edit/1', $location);
        $this->assertStringNotContainsString('Security/login', $location);
        $this->assertStringNotContainsString('?', $location);
    }

    public static function provideNewPagesUrlsAreNotRedirected(): array
    {
        return [
            'list' => ['path' => 'admin/pages'],
            'edit' => ['path' => 'admin/pages/edit/5'],
            'settings' => ['path' => 'admin/pages/settings/5'],
            'history' => ['path' => 'admin/pages/history/5'],
            'add with parent' => ['path' => 'admin/pages/add/7'],
            'add at root' => ['path' => 'admin/pages/add/0'],
        ];
    }

    #[DataProvider('provideNewPagesUrlsAreNotRedirected')]
    public function testNewPagesUrlsAreNotRedirected(string $path): void
    {
        $this->logInWithPermission('ADMIN');
        $this->assertNotRedirected($path);
    }

    public static function provideNonDigitShowIdIsNotRedirected(): array
    {
        return [
            'letters' => ['path' => 'admin/pages/edit/show/abc'],
            'empty' => ['path' => 'admin/pages/edit/show/'],
        ];
    }

    #[DataProvider('provideNonDigitShowIdIsNotRedirected')]
    public function testNonDigitShowIdIsNotRedirected(string $path): void
    {
        $this->logInWithPermission('ADMIN');
        $this->assertNotRedirected($path);
    }

    public static function provideModelAdminRecordLinkRedirects(): array
    {
        $widget = self::WIDGET_TAB;
        $gizmo = self::GIZMO_TAB;
        return [
            'item' => [
                'path' => "admin/redirect-test/$widget/EditForm/field/$widget/item/5",
                'expected' => '/admin/redirect-test/redirect-test-widgets/5',
            ],
            'item edit' => [
                'path' => "admin/redirect-test/$widget/EditForm/field/$widget/item/5/edit",
                'expected' => '/admin/redirect-test/redirect-test-widgets/5',
            ],
            'second model' => [
                'path' => "admin/redirect-test/$gizmo/EditForm/field/$gizmo/item/9",
                'expected' => '/admin/redirect-test/redirect-test-gizmos/9',
            ],
            'query string' => [
                'path' => "admin/redirect-test/$widget/EditForm/field/$widget/item/5?q=x",
                'expected' => '/admin/redirect-test/redirect-test-widgets/5',
            ],
            'new record' => [
                'path' => "admin/redirect-test/$gizmo/EditForm/field/$gizmo/item/new",
                'expected' => '/admin/redirect-test/redirect-test-gizmos/new',
            ],
        ];
    }

    #[DataProvider('provideModelAdminRecordLinkRedirects')]
    public function testModelAdminRecordLinkRedirects(string $path, string $expected): void
    {
        $this->logInWithPermission('ADMIN');
        $this->assertRedirectsTo($expected, $path);
    }

    public static function provideModelAdminTabLinkRedirects(): array
    {
        return [
            'first model' => [
                'path' => 'admin/redirect-test/' . self::WIDGET_TAB,
                'resource' => 'redirect-test-widgets',
            ],
            'second model' => [
                'path' => 'admin/redirect-test/' . self::GIZMO_TAB,
                'resource' => 'redirect-test-gizmos',
            ],
        ];
    }

    #[DataProvider('provideModelAdminTabLinkRedirects')]
    public function testModelAdminTabLinkRedirects(string $path, string $resource): void
    {
        $this->logInWithPermission('ADMIN');
        $response = $this->get($path);
        $this->assertSame(302, $response->getStatusCode());
        $location = (string) $response->getHeader('Location');
        $this->assertStringNotContainsString('?', $location);
        $this->assertMatchesRegularExpression("#/admin/redirect-test/$resource/?$#", $location);
    }

    public static function provideModelTabWithoutServedResourceIsNotRedirected(): array
    {
        $doohickey = self::DOOHICKEY_TAB;
        return [
            'unknown tab' => ['path' => 'admin/redirect-test/No-Such-Tab'],
            'unknown tab record' => ['path' => 'admin/redirect-test/No-Such-Tab/EditForm/field/No-Such-Tab/item/5'],
            'unserved admin' => ['path' => "admin/redirect-unserved/$doohickey"],
            'unserved admin record' => ['path' => "admin/redirect-unserved/$doohickey/EditForm/field/$doohickey/item/5"],
        ];
    }

    #[DataProvider('provideModelTabWithoutServedResourceIsNotRedirected')]
    public function testModelTabWithoutServedResourceIsNotRedirected(string $path): void
    {
        $this->logInWithPermission('ADMIN');
        $this->assertNotRedirected($path);
    }

    public static function provideNewModelAdminUrlsAreNotRedirected(): array
    {
        return [
            'section' => ['path' => 'admin/redirect-test'],
            'list' => ['path' => 'admin/redirect-test/redirect-test-widgets'],
            'record' => ['path' => 'admin/redirect-test/redirect-test-widgets/5'],
            'new record' => ['path' => 'admin/redirect-test/redirect-test-widgets/new'],
        ];
    }

    #[DataProvider('provideNewModelAdminUrlsAreNotRedirected')]
    public function testNewModelAdminUrlsAreNotRedirected(string $path): void
    {
        $this->logInWithPermission('ADMIN');
        $this->assertNotRedirected($path);
    }

    public function testTabNamedLikeItsResourceIsNotRedirected(): void
    {
        Config::modify()->set(RedirectTestAdmin::class, 'managed_models', [
            'redirect-test-widgets' => ['dataClass' => RedirectTestWidget::class],
        ]);
        $this->logInWithPermission('ADMIN');
        $this->assertNotRedirected('admin/redirect-test/redirect-test-widgets');
        $this->assertNotRedirected('admin/redirect-test/redirect-test-widgets/');
    }

    public function testNoRedirectUnderLegacyRouting(): void
    {
        $this->logInWithPermission('ADMIN');
        $threw = false;
        $response = null;
        // The old controller renders a page whose built assets are missing in the test environment
        set_error_handler(fn () => true, E_USER_NOTICE);
        try {
            $response = AdminRootController::withLegacyRouting(fn () => $this->get('admin/pages/edit/show/5'));
        } catch (Throwable) {
            $threw = true;
        } finally {
            restore_error_handler();
        }
        $this->assertTrue(
            $threw
            || $response->getStatusCode() !== 302
            || !str_ends_with((string) $response->getHeader('Location'), '/admin/pages/edit/5')
        );
    }
}
