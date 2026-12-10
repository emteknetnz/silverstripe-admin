<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\AdminShellController;
use SilverStripe\Admin\Api\ImportMapBuilder;
use SilverStripe\Admin\UserInterface;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Manifest\ModuleResourceLoader;
use SilverStripe\Security\SecurityToken;

class ModuleLoadingTest extends ApiTestCase
{
    private const IMPORT_MAP_TAG = '<script type="importmap">';

    private const CSS_RESOURCE = 'silverstripe/admin:client/dist/styles/GridField_print.css';

    private const CORE_SPECIFIERS = [
        'react' => 'silverstripe/admin:client/dist/esm/shims/react.js',
        'react-dom' => 'silverstripe/admin:client/dist/esm/shims/react-dom.js',
        'react-dom/client' => 'silverstripe/admin:client/dist/esm/shims/react-dom-client.js',
        'react/jsx-runtime' => 'silverstripe/admin:client/dist/esm/shims/jsx-runtime.js',
        'prop-types' => 'silverstripe/admin:client/dist/esm/shims/prop-types.js',
        'react-router-dom' => 'silverstripe/admin:client/dist/esm/shims/react-router-dom.js',
        '@silverstripe/admin' => 'silverstripe/admin:client/dist/esm/admin.js',
    ];

    protected $autoFollowRedirection = false;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(AdminShellController::class, 'shell_build', 'webpack');
    }

    public function testShellPageHasOneImportMapWithCoreSpecifiers(): void
    {
        $body = $this->shellPage();
        $this->assertSame(1, preg_match_all('#<script type="importmap">#', $body));
        $map = $this->importMap($body);
        $this->assertIsArray($map['imports'] ?? null);
        foreach (array_keys(ModuleLoadingTest::CORE_SPECIFIERS) as $specifier) {
            $this->assertArrayHasKey($specifier, $map['imports']);
        }
    }

    public function testImportMapComesBeforeFirstClassicScript(): void
    {
        $body = $this->shellPage();
        $mapPosition = strpos($body, ModuleLoadingTest::IMPORT_MAP_TAG);
        $scriptPosition = strpos($body, '<script src=');
        $this->assertIsInt($mapPosition);
        $this->assertIsInt($scriptPosition);
        $this->assertLessThan($scriptPosition, $mapPosition);
    }

    public static function provideCoreUrlCarriesContentHash(): array
    {
        $rows = [];
        foreach (ModuleLoadingTest::CORE_SPECIFIERS as $specifier => $resource) {
            $rows[$specifier] = [
                'specifier' => $specifier,
                'resource' => $resource,
            ];
        }
        return $rows;
    }

    #[DataProvider('provideCoreUrlCarriesContentHash')]
    public function testCoreUrlCarriesContentHash(string $specifier, string $resource): void
    {
        $map = $this->importMap($this->shellPage());
        $this->assertArrayHasKey($specifier, $map['imports'] ?? []);
        $this->assertSame($this->expectedUrl($resource), $map['imports'][$specifier]);
        $this->assertMatchesRegularExpression('#\?h=[0-9a-f]{12}$#', $map['imports'][$specifier]);
    }

    public function testModulePrefixEntryPointsAtDirectoryWithoutQueryString(): void
    {
        Config::modify()->set(UserInterface::class, 'modules', [
            'test-lib' => ['imports' => ['@test/lib/' => 'silverstripe/admin:client/dist/esm/']],
        ]);
        $map = $this->importMap($this->shellPage());
        $this->assertArrayHasKey('@test/lib/', $map['imports'] ?? []);
        $this->assertStringEndsWith('/client/dist/esm/', $map['imports']['@test/lib/']);
        $this->assertStringNotContainsString('?', $map['imports']['@test/lib/']);
        foreach (array_keys(ModuleLoadingTest::CORE_SPECIFIERS) as $specifier) {
            $this->assertArrayHasKey($specifier, $map['imports']);
        }
    }

    public function testModuleRedefiningCoreSpecifierThrows(): void
    {
        Config::modify()->set(UserInterface::class, 'modules', [
            'bad-module' => ['imports' => ['react' => 'silverstripe/admin:client/dist/js/vendor.js']],
        ]);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessageMatches('/bad-module/');
        (new ImportMapBuilder())->build();
    }

    public function testTwoModulesAddingSameSpecifierThrows(): void
    {
        Config::modify()->set(UserInterface::class, 'modules', [
            'module-a' => ['imports' => ['@test/x' => 'silverstripe/admin:client/dist/js/i18n.js']],
            'module-b' => ['imports' => ['@test/x' => 'silverstripe/admin:client/dist/js/vendor.js']],
        ]);
        $message = null;
        try {
            (new ImportMapBuilder())->build();
        } catch (LogicException $exception) {
            $message = $exception->getMessage();
        }
        $this->assertNotNull($message);
        $this->assertStringContainsString('module-a', $message);
        $this->assertStringContainsString('module-b', $message);
    }

    public function testModuleCssGivesOneHashedStylesheetLinkInHead(): void
    {
        Config::modify()->set(UserInterface::class, 'modules', [
            'test-css' => ['css' => ModuleLoadingTest::CSS_RESOURCE],
        ]);
        $body = $this->shellPage();
        $this->assertSame(
            1,
            preg_match_all('#<link rel="stylesheet" href="([^"]*GridField_print\.css[^"]*)"#', $body, $matches, PREG_OFFSET_CAPTURE)
        );
        $this->assertSame(
            $this->expectedUrl(ModuleLoadingTest::CSS_RESOURCE),
            htmlspecialchars_decode($matches[1][0][0])
        );
        $this->assertLessThan(strpos($body, '</head>'), $matches[0][0][1]);
    }

    public function testBootPayloadCarriesApiUrlAndRegistry(): void
    {
        $body = $this->shellPage();
        $this->assertSame(1, preg_match_all('#<script type="application/json" id="ss-boot">#', $body));
        $payload = $this->bootPayload($body);
        $this->assertIsArray($payload);
        $this->assertSame('/admin/api', $payload['apiUrl'] ?? null);
        $this->assertIsArray($payload['registry'] ?? null);
    }

    public function testHeadOrderIsImportMapPreloadStylesheetBoot(): void
    {
        Config::modify()->set(UserInterface::class, 'modules', [
            'test-css' => ['css' => ModuleLoadingTest::CSS_RESOURCE],
        ]);
        $body = $this->shellPage();
        $map = $this->importMap($body);
        $this->assertSame(1, preg_match_all('#<link rel="modulepreload" href="([^"]*)"#', $body, $preload, PREG_OFFSET_CAPTURE));
        $this->assertSame($map['imports']['@silverstripe/admin'] ?? null, htmlspecialchars_decode($preload[1][0][0]));
        $mapPosition = strpos($body, ModuleLoadingTest::IMPORT_MAP_TAG);
        $stylesheetPosition = strpos($body, 'GridField_print.css');
        $bootPosition = strpos($body, 'id="ss-boot"');
        $headEnd = strpos($body, '</head>');
        $this->assertIsInt($mapPosition);
        $this->assertIsInt($stylesheetPosition);
        $this->assertIsInt($bootPosition);
        $this->assertLessThan($preload[0][0][1], $mapPosition);
        $this->assertLessThan($stylesheetPosition, $preload[0][0][1]);
        $this->assertLessThan($bootPosition, $stylesheetPosition);
        $this->assertLessThan($headEnd, $bootPosition);
    }

    public static function provideApiRootCarriesClientConfig(): array
    {
        return [
            'editor' => ['role' => 'editor'],
            'no cms access' => ['role' => 'none'],
        ];
    }

    #[DataProvider('provideApiRootCarriesClientConfig')]
    public function testApiRootCarriesClientConfig(string $role): void
    {
        $this->actAs($role);
        $response = $this->apiGet('');
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertIsArray($body['config'] ?? null);
        $this->assertEqualsCanonicalizing(
            ['baseUrl', 'absoluteBaseUrl', 'adminUrl', 'routerBase', 'environment', 'debugging'],
            array_keys($body['config'])
        );
        $this->assertSame(Director::baseURL(), $body['config']['baseUrl']);
        $this->assertSame(Director::absoluteBaseURL(), $body['config']['absoluteBaseUrl']);
        $this->assertSame(AdminRootController::admin_url(), $body['config']['adminUrl']);
        $this->assertSame(
            rtrim(Controller::join_links(Director::baseURL(), AdminRootController::get_admin_route()), '/'),
            $body['config']['routerBase']
        );
        $this->assertSame(Director::get_environment_type(), $body['config']['environment']);
        $this->assertSame(Director::isDev(), $body['config']['debugging']);
        $this->assertIsString($body['securityID'] ?? null);
        $this->assertNotSame('', $body['securityID']);
    }

    public function testInlineConfigKeepsOnlyKeysReadBeforeRootLoads(): void
    {
        $tokenName = SecurityToken::create()->getName();
        $config = $this->inlineConfig($this->shellPage());
        $this->assertEqualsCanonicalizing(['apiUrl', 'routerBase', $tokenName, 'sections'], array_keys($config));
        $this->assertArrayNotHasKey('absoluteBaseUrl', $config);
        $this->assertSame('/admin/api', $config['apiUrl']);
        $this->assertSame('/admin', $config['routerBase']);
        $this->assertIsString($config[$tokenName]);
        $this->assertNotSame('', $config[$tokenName]);
        $this->assertSame([], $config['sections']);
    }

    public function testAppConfigAddsPrefixEntryForTestModule(): void
    {
        $prefix = UserInterface::config()->get('modules')['app-extension-seams']['imports']['@app/extension-seams/'] ?? null;
        $this->assertIsString($prefix);
        $map = $this->importMap($this->shellPage());
        $this->assertArrayHasKey('@app/extension-seams/', $map['imports'] ?? []);
        $this->assertStringEndsWith('/_resources/app/client/dist/lib/', $map['imports']['@app/extension-seams/']);
        $this->assertStringNotContainsString('?', $map['imports']['@app/extension-seams/']);
        foreach (array_keys(ModuleLoadingTest::CORE_SPECIFIERS) as $specifier) {
            $this->assertArrayHasKey($specifier, $map['imports']);
        }
    }

    public function testAppConfigLinksTestModuleStylesheetWithContentHash(): void
    {
        $body = $this->shellPage();
        $this->assertSame(
            1,
            preg_match_all(
                '#<link rel="stylesheet" href="([^"]*_resources/app/client/dist/styles\.css[^"]*)"#',
                $body,
                $matches,
                PREG_OFFSET_CAPTURE
            )
        );
        $this->assertSame(
            1,
            preg_match(
                '#/_resources/app/client/dist/styles\.css\?h=([0-9a-f]{12})$#',
                htmlspecialchars_decode($matches[1][0][0]),
                $hashMatch
            )
        );
        $this->assertSame(substr(md5_file(Director::baseFolder() . '/app/client/dist/styles.css'), 0, 12), $hashMatch[1]);
        $this->assertLessThan(strpos($body, '</head>'), $matches[0][0][1]);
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

    private function inlineConfig(string $body): array
    {
        preg_match('#window\.ss\.config = (\{.*?\});</script>#s', $body, $matches);
        return json_decode($matches[1] ?? 'null', true) ?? [];
    }

    private function bootPayload(string $body): array
    {
        preg_match('#<script type="application/json" id="ss-boot">(.*?)</script>#s', $body, $matches);
        return json_decode($matches[1] ?? 'null', true) ?? [];
    }

    private function expectedUrl(string $resource): string
    {
        $resolved = ModuleResourceLoader::singleton()->resolveResource($resource);
        return strtok($resolved->getURL(), '?') . '?h=' . substr(md5_file($resolved->getPath()), 0, 12);
    }
}
