<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\AdminShellController;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Manifest\ModuleResourceLoader;

class ViteShellTest extends ApiTestCase
{
    private const BOOT_LINE = '<script type="module">import { bootShell } from \'@silverstripe/admin\'; bootShell();</script>';

    protected $autoFollowRedirection = false;

    public function testViteShellLoadsNoVendorOrWebpackShellScript(): void
    {
        Config::modify()->set(AdminShellController::class, 'shell_build', 'vite');
        $body = $this->shellPage();
        $this->assertDoesNotMatchRegularExpression('#<script[^>]*src="[^"]*client/dist/js/vendor\.js#', $body);
        $this->assertDoesNotMatchRegularExpression('#<script[^>]*src="[^"]*client/dist/js/shell\.js#', $body);
        $this->assertStringNotContainsString('client/dist/js/vendor.js', $body);
    }

    public function testViteShellHasOneModuleScriptAfterClassicI18nScripts(): void
    {
        Config::modify()->set(AdminShellController::class, 'shell_build', 'vite');
        $body = $this->shellPage();
        $this->assertSame(1, preg_match_all('#<script type="module">#', $body));
        $modulePosition = strpos($body, ViteShellTest::BOOT_LINE);
        $i18nPosition = strpos($body, '<script src="' . $this->findScriptSrc($body, 'client/dist/js/i18n.js'));
        $langPosition = strpos($body, '<script src="' . $this->findScriptSrc($body, 'client/lang/en.js'));
        $this->assertIsInt($modulePosition);
        $this->assertIsInt($i18nPosition);
        $this->assertIsInt($langPosition);
        $this->assertGreaterThan($i18nPosition, $modulePosition);
        $this->assertGreaterThan($langPosition, $modulePosition);
        $this->assertLessThan(strpos($body, '</body>'), $modulePosition);
    }

    public static function provideViteImportMapEntryPointsAtBuildWithContentHash(): array
    {
        return [
            'react' => [
                'specifier' => 'react',
                'resource' => 'silverstripe/admin:client/dist/esm/vendor/react.js',
            ],
            'react-dom' => [
                'specifier' => 'react-dom',
                'resource' => 'silverstripe/admin:client/dist/esm/vendor/react-dom.js',
            ],
            'react-dom/client' => [
                'specifier' => 'react-dom/client',
                'resource' => 'silverstripe/admin:client/dist/esm/vendor/react-dom-client.js',
            ],
            'react/jsx-runtime' => [
                'specifier' => 'react/jsx-runtime',
                'resource' => 'silverstripe/admin:client/dist/esm/vendor/jsx-runtime.js',
            ],
            'prop-types' => [
                'specifier' => 'prop-types',
                'resource' => 'silverstripe/admin:client/dist/esm/vendor/prop-types.js',
            ],
            'react-router-dom' => [
                'specifier' => 'react-router-dom',
                'resource' => 'silverstripe/admin:client/dist/esm/vendor/react-router-dom.js',
            ],
            '@silverstripe/admin' => [
                'specifier' => '@silverstripe/admin',
                'resource' => 'silverstripe/admin:client/dist/esm/library.js',
            ],
        ];
    }

    #[DataProvider('provideViteImportMapEntryPointsAtBuildWithContentHash')]
    public function testViteImportMapEntryPointsAtBuildWithContentHash(string $specifier, string $resource): void
    {
        Config::modify()->set(AdminShellController::class, 'shell_build', 'vite');
        $map = $this->importMap($this->shellPage());
        $this->assertArrayHasKey($specifier, $map['imports'] ?? []);
        $url = $map['imports'][$specifier];
        $this->assertMatchesRegularExpression('#/client/dist/esm/(vendor/|library\.js)#', $url);
        $this->assertSame($this->expectedUrl($resource), $url);
        $this->assertMatchesRegularExpression('#\?h=[0-9a-f]{12}$#', $url);
        $this->assertStringContainsString(
            $specifier === '@silverstripe/admin' ? 'client/dist/esm/library.js?h=' : 'client/dist/esm/vendor/',
            $url
        );
    }

    public function testViteShellKeepsStylesheetI18nConfigBootAndPreloadsLibrary(): void
    {
        Config::modify()->set(AdminShellController::class, 'shell_build', 'vite');
        $body = $this->shellPage();
        $map = $this->importMap($body);
        $this->assertSame(1, preg_match_all('#<link rel="stylesheet" href="[^"]*client/dist/styles/bundle\.css[^"]*"#', $body));
        $this->assertSame(1, preg_match_all('#<script src="[^"]*client/dist/js/i18n\.js[^"]*"></script>#', $body));
        $this->assertSame(1, preg_match_all('#<script src="[^"]*client/lang/en\.js[^"]*"></script>#', $body));
        $this->assertStringContainsString('window.ss.config = {', $body);
        $this->assertSame(1, preg_match_all('#<script type="application/json" id="ss-boot">#', $body));
        $this->assertSame(1, preg_match_all('#<link rel="modulepreload" href="([^"]*)"#', $body, $preload));
        $href = htmlspecialchars_decode($preload[1][0]);
        $this->assertSame($map['imports']['@silverstripe/admin'] ?? null, $href);
        $this->assertStringContainsString('client/dist/esm/library.js?h=', $href);
    }

    public function testWebpackShellIsTheOldPage(): void
    {
        Config::modify()->set(AdminShellController::class, 'shell_build', 'webpack');
        $body = $this->shellPage();
        $map = $this->importMap($body);
        $this->assertSame(1, preg_match_all('#<script src="[^"]*client/dist/js/vendor\.js[^"]*"></script>#', $body, $vendor, PREG_OFFSET_CAPTURE));
        $this->assertSame(1, preg_match_all('#<script src="[^"]*client/dist/js/shell\.js[^"]*"></script>#', $body, $shell, PREG_OFFSET_CAPTURE));
        $this->assertLessThan($shell[0][0][1], $vendor[0][0][1]);
        $this->assertSame(0, preg_match_all('#<script type="module">#', $body));
        $this->assertSame(
            $this->expectedUrl('silverstripe/admin:client/dist/esm/shims/react.js'),
            $map['imports']['react'] ?? null
        );
        $this->assertSame(
            $this->expectedUrl('silverstripe/admin:client/dist/esm/admin.js'),
            $map['imports']['@silverstripe/admin'] ?? null
        );
    }

    public function testShellBuildConfigDefaultIsWebpackOrVite(): void
    {
        $this->assertContains(AdminShellController::config()->get('shell_build'), ['webpack', 'vite']);
    }

    private function findScriptSrc(string $body, string $needle): string
    {
        preg_match('#<script src="([^"]*' . preg_quote($needle, '#') . '[^"]*)"#', $body, $matches);
        $this->assertArrayHasKey(1, $matches);
        return $matches[1];
    }

    private function shellPage(): string
    {
        $this->actAs('editor');
        $response = $this->get('admin/pages');
        $this->assertSame(200, $response->getStatusCode());
        return $response->getBody();
    }

    private function importMap(string $body): array
    {
        preg_match('#<script type="importmap">(.*?)</script>#s', $body, $matches);
        return json_decode($matches[1] ?? 'null', true) ?? [];
    }

    private function expectedUrl(string $resource): string
    {
        $resolved = ModuleResourceLoader::singleton()->resolveResource($resource);
        return strtok($resolved->getURL(), '?') . '?h=' . substr(md5_file($resolved->getPath()), 0, 12);
    }
}
