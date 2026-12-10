<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\AdminShellController;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;

class ShellTest extends ApiTestCase
{
    private const SCRIPT_TAG = '#<script[^>]+src="[^"]*client/dist/js/shell\.js[^"]*"#';

    protected $autoFollowRedirection = false;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(AdminShellController::class, 'shell_build', 'webpack');
    }

    public function testEditorGetsShellPage(): void
    {
        $this->actAs('editor');
        $response = $this->get('admin/pages');
        $body = $response->getBody();
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringStartsWith('text/html', $response->getHeader('Content-Type'));
        $this->assertMatchesRegularExpression(self::SCRIPT_TAG, $body);
        $this->assertStringContainsString('"apiUrl"', $body);
        $this->assertStringContainsString('"routerBase"', $body);
        $this->assertStringNotContainsString('client/dist/js/bundle.js', $body);
    }

    public static function provideEveryAdminUrlGetsShellPage(): array
    {
        return [
            'bare admin' => ['url' => 'admin'],
            'edit screen' => ['url' => 'admin/pages/edit/show/1'],
            'unknown section' => ['url' => 'admin/not-a-section/view/2'],
        ];
    }

    #[DataProvider('provideEveryAdminUrlGetsShellPage')]
    public function testEveryAdminUrlGetsShellPage(string $url): void
    {
        $this->actAs('editor');
        $response = $this->get($url);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertMatchesRegularExpression(self::SCRIPT_TAG, $response->getBody());
    }

    public function testAnonymousShellRequestRedirectsToLogin(): void
    {
        $this->loginAnonymously();
        $response = $this->get('admin/pages');
        $location = $response->getHeader('Location');
        $this->assertSame(302, $response->getStatusCode());
        $this->assertStringContainsString('Security/login', $location);
        $this->assertStringContainsString('BackURL=/admin/pages', urldecode($location));
    }

    public function testAnonymousBareAdminRedirectsToLoginNotDefaultPanel(): void
    {
        $this->loginAnonymously();
        $response = $this->get('admin');
        $location = $response->getHeader('Location');
        $this->assertSame(302, $response->getStatusCode());
        $this->assertStringContainsString('Security/login', $location);
        $this->assertStringContainsString('BackURL=/admin', urldecode($location));
        $this->assertStringNotContainsString('/admin/pages', urldecode($location));
    }

    public function testEditorMenuHasPagesAndNotSecurity(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('admin/menu');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
        $items = $this->menuItems($response);
        $pages = $items['SilverStripe-CMS-Controllers-CMSMain'] ?? null;
        $this->assertNotNull($pages);
        $this->assertSame('Pages', $pages['title']);
        $this->assertSame('component', $pages['type']);
        $this->assertStringEndsWith('admin/pages', rtrim($pages['url'], '/'));
        $this->assertArrayNotHasKey('SilverStripe-Admin-SecurityAdmin', $items);
    }

    public function testMenuWithoutCmsAccessHasNoPages(): void
    {
        $this->actAs('none');
        $response = $this->apiGet('admin/menu');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayNotHasKey('SilverStripe-CMS-Controllers-CMSMain', $this->menuItems($response));
    }

    public function testMenuSectionTypes(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('admin/menu');
        $this->assertSame(200, $response->getStatusCode());
        $items = $this->menuItems($response);
        $components = [
            'SilverStripe-CMS-Controllers-CMSMain',
            'SilverStripe-AssetAdmin-Controller-AssetAdmin',
            'SilverStripe-Reports-ReportAdmin',
            'SilverStripe-SiteConfig-SiteConfigLeftAndMain',
            'SilverStripe-Admin-SecurityAdmin',
        ];
        foreach ($components as $code) {
            $this->assertArrayHasKey($code, $items);
            $this->assertSame('component', $items[$code]['type']);
        }
        $this->assertArrayHasKey('SilverStripe-VersionedAdmin-ArchiveAdmin', $items);
        $this->assertSame('placeholder', $items['SilverStripe-VersionedAdmin-ArchiveAdmin']['type']);
        foreach ($items as $item) {
            foreach (['code', 'title', 'url', 'type'] as $key) {
                $this->assertIsString($item[$key] ?? null);
            }
            $this->assertContains($item['type'], ['model', 'component', 'placeholder', 'link']);
        }
    }

    public function testAnonymousMenuRequestIsJson401(): void
    {
        $this->loginAnonymously();
        $response = $this->apiGet('admin/menu');
        $this->assertApiError($response, 401, 'unauthenticated');
        $this->assertStringNotContainsString('<html', $response->getBody());
    }

    public function testApiRootIsNotSwallowedByShell(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('');
        $body = json_decode($response->getBody(), true);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
        $this->assertIsString($body['securityID'] ?? null);
        $this->assertNotSame('', $body['securityID']);
        $this->assertDoesNotMatchRegularExpression(self::SCRIPT_TAG, $response->getBody());
    }

    /**
     * Menu entries keyed by code. A missing items list gives an empty array, so the caller's assertions fail.
     */
    private function menuItems(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        $this->assertIsArray($body['items'] ?? null);
        $this->assertTrue(array_is_list($body['items']));
        return array_column($body['items'], null, 'code');
    }
}
