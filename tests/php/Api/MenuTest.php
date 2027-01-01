<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\CMSMenu;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Admin\SecurityAdmin;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;

class MenuTest extends ApiTestCase
{
    protected $usesDatabase = true;

    private const SECURITY = 'SilverStripe-Admin-SecurityAdmin';

    private const SETTINGS = 'SilverStripe-SiteConfig-SiteConfigLeftAndMain';

    private const LINK = 'MenuTestLink';

    protected function tearDown(): void
    {
        CMSMenu::remove_menu_item(MenuTest::LINK);
        parent::tearDown();
    }

    private function getMenu(string $role): array
    {
        $this->actAs($role);
        $response = $this->apiGet('admin/api/admin/menu', 'menu');
        $this->assertStatus(200, $response);
        return json_decode((string) $response->getBody(), true);
    }

    private function findItem(array $body, string $code): ?array
    {
        foreach ($body['items'] as $item) {
            if ($item['code'] === $code) {
                return $item;
            }
        }
        return null;
    }

    public function testAnonymousIsUnauthenticated(): void
    {
        $this->actAs('anonymous');
        $response = $this->apiGet('admin/api/admin/menu', 'menu');
        $this->assertStatus(401, $response);
        $body = json_decode((string) $response->getBody(), true);
        $this->assertSame('unauthenticated', $body['errors'][0]['code']);
    }

    public function testSecurityEntryIsModelWithResources(): void
    {
        $item = $this->findItem($this->getMenu('administrator'), MenuTest::SECURITY);
        $this->assertSame([
            'code' => 'SilverStripe-Admin-SecurityAdmin',
            'title' => 'Security',
            'url' => Director::baseURL() . 'admin/security/',
            'type' => 'model',
            'resources' => [
                ['name' => 'members', 'title' => 'Users', 'singular' => 'Member', 'module' => 'framework'],
                ['name' => 'groups', 'title' => 'Groups', 'singular' => 'Group', 'module' => 'framework'],
                ['name' => 'permission-roles', 'title' => 'Roles', 'singular' => 'Role', 'module' => 'framework'],
            ],
        ], $item);
    }

    public function testModelAdminResourceKeepsItsTabTitleAndGetsTheSingularName(): void
    {
        $item = $this->findItem($this->getMenu('administrator'), MenuTest::SECURITY);
        $this->assertSame([
            ['name' => 'members', 'title' => 'Users', 'singular' => 'Member', 'module' => 'framework'],
            ['name' => 'groups', 'title' => 'Groups', 'singular' => 'Group', 'module' => 'framework'],
            ['name' => 'permission-roles', 'title' => 'Roles', 'singular' => 'Role', 'module' => 'framework'],
        ], $item['resources']);
    }

    public static function provideSectionResourceHasThePluralTitleAndTheSingularName(): array
    {
        return [
            'pages' => [
                'code' => 'SilverStripe-CMS-Controllers-CMSMain',
                'expected' => [['name' => 'pages', 'title' => 'Pages', 'singular' => 'Page', 'module' => 'cms']],
            ],
            'archive' => [
                'code' => 'SilverStripe-VersionedAdmin-ArchiveAdmin',
                'expected' => [['name' => 'pages', 'title' => 'Pages', 'singular' => 'Page', 'module' => 'cms']],
            ],
            'files' => [
                'code' => 'SilverStripe-AssetAdmin-Controller-AssetAdmin',
                'expected' => [['name' => 'files', 'title' => 'Files', 'singular' => 'File', 'module' => 'assets']],
            ],
        ];
    }

    #[DataProvider('provideSectionResourceHasThePluralTitleAndTheSingularName')]
    public function testSectionResourceHasThePluralTitleAndTheSingularName(string $code, array $expected): void
    {
        $item = $this->findItem($this->getMenu('administrator'), $code);
        $this->assertNotNull($item);
        $this->assertSame($expected, $item['resources']);
    }

    public function testTitledResourceHandlerResourceUsesItsResourceTitleForBothNames(): void
    {
        $item = $this->findItem($this->getMenu('administrator'), 'SilverStripe-Reports-ReportAdmin');
        $this->assertNotNull($item);
        $this->assertSame(
            [['name' => 'reports', 'title' => 'Reports', 'singular' => 'Reports', 'module' => 'reports']],
            $item['resources']
        );
    }

    private function adminClassOf(string $code): string
    {
        return str_replace('-', '\\', $code);
    }

    public function testEveryEntryHasRootRelativeUrlAndOnlyPagesAndFilesHaveComponentFile(): void
    {
        $body = $this->getMenu('administrator');
        $this->assertNotEmpty($body['items']);
        foreach ($body['items'] as $item) {
            $this->assertStringStartsWith('/', $item['url']);
            $this->assertStringEndsWith('/', $item['url']);
            if (!in_array($item['code'], ['SilverStripe-CMS-Controllers-CMSMain', 'SilverStripe-AssetAdmin-Controller-AssetAdmin'], true)) {
                $this->assertArrayNotHasKey('componentFile', $item);
            }
            $this->assertIsString($item['title']);
            $this->assertNotSame('', $item['title']);
            if ($item['code'] === 'SilverStripe-CMS-Controllers-CMSMain') {
                $this->assertSame('placeholder', $item['type']);
                $this->assertSame([['name' => 'pages', 'title' => 'Pages', 'singular' => 'Page', 'module' => 'cms']], $item['resources']);
                // The hash is there only when the file is built
                $file = Director::baseURL() . '_resources/vendor/silverstripe/cms/client/dist/esm/sections/PagesSection.js';
                $this->assertMatchesRegularExpression('#^' . preg_quote($file, '#') . '(\?h=[0-9a-f]+)?$#', $item['componentFile']);
            } elseif ($item['code'] === 'SilverStripe-AssetAdmin-Controller-AssetAdmin') {
                $this->assertSame('placeholder', $item['type']);
                $this->assertSame([['name' => 'files', 'title' => 'Files', 'singular' => 'File', 'module' => 'assets']], $item['resources']);
                $file = Director::baseURL() . '_resources/vendor/silverstripe/asset-admin/client/dist/esm/sections/FilesSection.js';
                $this->assertArrayHasKey('componentFile', $item);
                $this->assertMatchesRegularExpression('#^' . preg_quote($file, '#') . '(\?h=[0-9a-f]+)?$#', $item['componentFile']);
            } elseif ($item['code'] === 'SilverStripe-VersionedAdmin-ArchiveAdmin') {
                $this->assertSame('placeholder', $item['type']);
                $this->assertSame([['name' => 'pages', 'title' => 'Pages', 'singular' => 'Page', 'module' => 'cms']], $item['resources']);
            } elseif ($item['code'] === 'SilverStripe-Reports-ReportAdmin') {
                $this->assertSame('placeholder', $item['type']);
                $this->assertArrayHasKey('resources', $item);
                $this->assertCount(1, $item['resources']);
                $this->assertSame('reports', $item['resources'][0]['name']);
                $this->assertSame('reports', $item['resources'][0]['module']);
                $this->assertSame(['name', 'title', 'singular', 'module'], array_keys($item['resources'][0]));
            } elseif (in_array($item['code'], [MenuTest::SECURITY, MenuTest::SETTINGS], true)) {
                continue;
            } elseif (in_array($this->adminClassOf($item['code']), MenuBuilder::config()->get('served_model_admins'), true)) {
                $this->assertSame('model', $item['type']);
                $this->assertArrayHasKey('resources', $item);
            } else {
                $this->assertSame('placeholder', $item['type']);
                $this->assertArrayNotHasKey('resources', $item);
            }
        }
    }

    public static function provideSectionsByRole(): array
    {
        return [
            'administrator' => ['role' => 'administrator', 'hasSecurity' => true, 'hasSettings' => true],
            'editor' => ['role' => 'editor', 'hasSecurity' => false, 'hasSettings' => true],
            'viewer' => ['role' => 'viewer', 'hasSecurity' => false, 'hasSettings' => false],
        ];
    }

    #[DataProvider('provideSectionsByRole')]
    public function testSectionsByRole(string $role, bool $hasSecurity, bool $hasSettings): void
    {
        $codes = array_column($this->getMenu($role)['items'], 'code');
        $this->assertNotEmpty($codes);
        $this->assertSame($hasSecurity, in_array(MenuTest::SECURITY, $codes, true));
        $this->assertSame($hasSettings, in_array(MenuTest::SETTINGS, $codes, true));
    }

    public function testNoPermissionsGetsEmptyMenu(): void
    {
        $this->assertSame(['items' => []], $this->getMenu('no-permissions'));
    }

    public function testSettingsEntryIsPlaceholderWithSiteConfigResource(): void
    {
        $item = $this->findItem($this->getMenu('editor'), MenuTest::SETTINGS);
        $this->assertNotNull($item);
        ksort($item);
        $this->assertSame([
            'code' => 'SilverStripe-SiteConfig-SiteConfigLeftAndMain',
            'resources' => [['name' => 'site-config', 'title' => 'Site Configs', 'singular' => 'Site Config', 'module' => 'siteconfig']],
            'title' => 'Settings',
            'type' => 'placeholder',
            'url' => Director::baseURL() . 'admin/settings/',
        ], $item);
    }

    public function testModelAdminNotServedIsPlaceholderWithoutResources(): void
    {
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', []);
        $item = $this->findItem($this->getMenu('administrator'), MenuTest::SECURITY);
        $this->assertNotNull($item);
        $this->assertSame('placeholder', $item['type']);
        $this->assertArrayNotHasKey('resources', $item);
    }

    public function testManagedModelWithNoServedEntryIsListedThroughItsGenericResource(): void
    {
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => Member::class],
            ['class' => Group::class],
        ]);
        $item = $this->findItem($this->getMenu('administrator'), MenuTest::SECURITY);
        $this->assertNotNull($item);
        $this->assertSame([
            ['name' => 'members', 'title' => 'Users', 'singular' => 'Member', 'module' => 'framework'],
            ['name' => 'groups', 'title' => 'Groups', 'singular' => 'Group', 'module' => 'framework'],
            ['name' => 'permission-roles', 'title' => 'Roles', 'singular' => 'Role', 'module' => 'framework'],
        ], $item['resources']);
    }

    public function testModelResourceTakesTheServedEntrySegmentFromConfig(): void
    {
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => Member::class, 'module' => 'people'],
            ['class' => Group::class],
        ]);
        $item = $this->findItem($this->getMenu('administrator'), MenuTest::SECURITY);
        $this->assertNotNull($item);
        $this->assertSame([
            ['name' => 'members', 'title' => 'Users', 'singular' => 'Member', 'module' => 'people'],
            ['name' => 'groups', 'title' => 'Groups', 'singular' => 'Group', 'module' => 'framework'],
            ['name' => 'permission-roles', 'title' => 'Roles', 'singular' => 'Role', 'module' => 'framework'],
        ], $item['resources']);
    }

    public function testLinkEntryKeepsConfiguredUrl(): void
    {
        CMSMenu::add_link(MenuTest::LINK, 'Help', 'https://www.example.com/help');
        $item = $this->findItem($this->getMenu('viewer'), MenuTest::LINK);
        $this->assertNotNull($item);
        ksort($item);
        $this->assertSame([
            'code' => 'MenuTestLink',
            'title' => 'Help',
            'type' => 'link',
            'url' => 'https://www.example.com/help',
        ], $item);
    }

    public function testMenuNameIsReservedInAdminSegmentOnly(): void
    {
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/framework/menu', 'menu');
        $this->assertStatus(404, $response);
        $body = json_decode((string) $response->getBody(), true);
        $this->assertSame('not_found', $body['errors'][0]['code']);
    }

    public function testSectionWhoseControllerClassResolvesHasComponentFileByTheClassChain(): void
    {
        Config::modify()->set(ComponentRegistry::class, ModelAdmin::class, [
            'component' => 'silverstripe/admin:tests/php/Api/MenuTest/section.js',
        ]);
        $body = $this->getMenu('administrator');
        $item = $this->findItem($body, MenuTest::SECURITY);
        $this->assertSame(
            Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/Api/MenuTest/section.js',
            $item['componentFile']
        );
        $this->assertSame('model', $item['type']);
        $this->assertSame([
            ['name' => 'members', 'title' => 'Users', 'singular' => 'Member', 'module' => 'framework'],
            ['name' => 'groups', 'title' => 'Groups', 'singular' => 'Group', 'module' => 'framework'],
            ['name' => 'permission-roles', 'title' => 'Roles', 'singular' => 'Role', 'module' => 'framework'],
        ], $item['resources']);
        $this->assertArrayNotHasKey('componentFile', $this->findItem($body, MenuTest::SETTINGS));
    }

    public function testExactEntryAppliesToTheSectionClassOnlyAndLinkNeverHasComponentFile(): void
    {
        Config::modify()->set(ComponentRegistry::class, SecurityAdmin::class, [
            'component' => 'silverstripe/admin:tests/php/Api/MenuTest/security.js',
            'exact' => true,
        ]);
        CMSMenu::add_link(MenuTest::LINK, 'Help', 'https://www.example.com/help');
        $body = $this->getMenu('administrator');
        $this->assertSame(
            Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/Api/MenuTest/security.js',
            $this->findItem($body, MenuTest::SECURITY)['componentFile']
        );
        $this->assertArrayNotHasKey('componentFile', $this->findItem($body, MenuTest::SETTINGS));
        $this->assertArrayNotHasKey('componentFile', $this->findItem($body, MenuTest::LINK));
    }
}
