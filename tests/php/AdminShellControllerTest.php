<?php

namespace SilverStripe\Admin\Tests;

use stdClass;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Contract\ContractAssertions;
use SilverStripe\Admin\UserInterface;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\FunctionalTest;

class AdminShellControllerTest extends FunctionalTest
{
    use ContractAssertions;

    protected $usesDatabase = true;

    protected $autoFollowRedirection = false;

    private const BOOT_LINE = "import { bootShell } from '@silverstripe/admin'; bootShell();";

    private const CORE_FILES = [
        'react' => 'client/dist/esm/vendor/react.js',
        'react-dom' => 'client/dist/esm/vendor/react-dom.js',
        'react-dom/client' => 'client/dist/esm/vendor/react-dom-client.js',
        'react/jsx-runtime' => 'client/dist/esm/vendor/jsx-runtime.js',
        'prop-types' => 'client/dist/esm/vendor/prop-types.js',
        'react-router-dom' => 'client/dist/esm/vendor/react-router-dom.js',
        '@silverstripe/admin' => 'client/dist/esm/library.js',
    ];

    public function testShellPageHasOneImportMapWithCoreEntriesFirst(): void
    {
        $body = $this->getShellBody();
        $this->assertSame(1, preg_match_all('#<script type="importmap">#', $body));
        $this->assertSame(1, preg_match_all('#type="importmap"#', $body));
        $imports = $this->parseImportMap($body)['imports'];
        $this->assertSame(
            array_keys(self::CORE_FILES),
            array_slice(array_keys($imports), 0, 7)
        );
        foreach (self::CORE_FILES as $specifier => $file) {
            $this->assertSame($this->expectedUrl($file), $imports[$specifier]);
        }
    }

    public function testShellPageHeadOrder(): void
    {
        $body = $this->getShellBody();
        $map = $this->parseImportMap($body);
        $this->assertSame(1, preg_match_all('#<link rel="modulepreload" href="([^"]*)"#', $body, $preloads));
        $this->assertSame($map['imports']['@silverstripe/admin'], htmlspecialchars_decode($preloads[1][0]));
        $links = $this->parseStylesheetLinks($body);
        $this->assertStringStartsWith(
            Director::baseURL() . '_resources/vendor/silverstripe/admin/client/static/styles/bundle.css',
            $links[0]['href']
        );
        $this->assertSame($this->expectedUrl('client/dist/esm/shell.css'), $links[1]['href']);
        $this->assertSame(1, substr_count($body, 'client/dist/esm/shell.css'));
        $this->assertSame(0, substr_count($body, 'client/dist/styles/bundle.css'));
        $offsets = [
            strpos($body, '<script type="importmap">'),
            strpos($body, '<link rel="modulepreload"'),
            $links[0]['offset'],
            $links[1]['offset'],
            strpos($body, '<script type="application/json" id="ss-boot">'),
            strpos($body, '</head>'),
        ];
        $this->assertNotContains(false, $offsets, true);
        $sorted = $offsets;
        sort($sorted);
        $this->assertSame($sorted, $offsets);
        $this->assertSame(count($offsets), count(array_unique($offsets)));
        $scriptSrc = strpos($body, '<script src=');
        $this->assertTrue($scriptSrc === false || $scriptSrc > $offsets[0]);
    }

    public function testModuleStylesheetsFollowShellCssInConfigOrder(): void
    {
        Config::modify()->merge(UserInterface::class, 'modules', [
            'test-css' => ['css' => 'silverstripe/admin:tests/php/ImportMapBuilderTest/styles.css'],
        ]);
        $body = $this->getShellBody();
        $links = $this->parseStylesheetLinks($body);
        $hrefs = array_column($links, 'href');
        $this->assertStringContainsString('client/static/styles/bundle.css', $hrefs[0]);
        $this->assertSame($this->expectedUrl('client/dist/esm/shell.css'), $hrefs[1]);
        $position = array_search($this->expectedUrl('tests/php/ImportMapBuilderTest/styles.css'), $hrefs, true);
        $this->assertIsInt($position);
        $this->assertGreaterThan(1, $position);
        $this->assertLessThan(strpos($body, 'id="ss-boot"'), $links[$position]['offset']);
    }

    public function testProjectStylesheetIsLinkedLastAfterShellCss(): void
    {
        Config::modify()->merge(UserInterface::class, 'modules', [
            'test-css' => ['css' => 'silverstripe/admin:tests/php/ImportMapBuilderTest/styles.css'],
            'app-theme' => ['css' => 'vendor/silverstripe/admin/tests/php/AdminShellControllerTest/admin-theme.css'],
        ]);
        $body = $this->getShellBody();
        $links = $this->parseStylesheetLinks($body);
        $bootOffset = strpos($body, 'id="ss-boot"');
        $hrefs = array_column($links, 'href');
        $last = $links[array_key_last($links)];
        $this->assertStringContainsString('client/static/styles/bundle.css', $hrefs[0]);
        $this->assertSame($this->expectedUrl('client/dist/esm/shell.css'), $hrefs[1]);
        $position = array_search($this->expectedUrl('tests/php/ImportMapBuilderTest/styles.css'), $hrefs, true);
        $this->assertIsInt($position);
        $this->assertGreaterThan(1, $position);
        $this->assertLessThan(array_key_last($links), $position);
        $this->assertSame($this->expectedUrl('tests/php/AdminShellControllerTest/admin-theme.css'), $last['href']);
        $this->assertLessThan($bootOffset, $last['offset']);
        $this->assertSame(
            0,
            substr_count(substr($body, $last['offset'] + 1, $bootOffset - $last['offset'] - 1), '<link rel="stylesheet"')
        );
    }

    public function testBootPayloadHasExactlyItsThreeKeys(): void
    {
        $body = $this->getShellBody();
        $this->assertSame(1, preg_match_all('#<script type="application/json" id="ss-boot">#', $body));
        preg_match('#<script type="application/json" id="ss-boot">(.*?)</script>#s', $body, $matches);
        $payload = json_decode($matches[1]);
        $this->assertSame(['apiUrl', 'routerBase', 'registry'], array_keys(get_object_vars($payload)));
        $this->assertSame('/admin/api', $payload->apiUrl);
        $this->assertSame('/admin', $payload->routerBase);
        $this->assertInstanceOf(stdClass::class, $payload->registry);
        $this->assertSame([], get_object_vars($payload->registry));
    }

    public function testBootPayloadMatchesItsSchema(): void
    {
        $body = $this->getShellBody();
        preg_match('#<script type="application/json" id="ss-boot">(.*?)</script>#s', $body, $matches);
        $this->assertMatchesContract($matches[1], 'ss-boot');
        $this->recordContractFixture($matches[1], 'ss-boot', 'shell-page');
    }

    public function testShellPageHasNoInlineScriptButItsDataAndModuleScripts(): void
    {
        $body = $this->getShellBody();
        preg_match_all('#<script\b([^>]*)>(.*?)</script>#s', $body, $matches, PREG_SET_ORDER);
        $inline = array_values(array_filter($matches, static fn (array $match) => !str_contains($match[1], 'src=')));
        $this->assertCount(3, $inline);
        $this->assertStringContainsString('type="importmap"', $inline[0][1]);
        $this->assertStringContainsString('type="application/json"', $inline[1][1]);
        $this->assertStringContainsString('id="ss-boot"', $inline[1][1]);
        $this->assertStringContainsString('type="module"', $inline[2][1]);
        $this->assertSame(self::BOOT_LINE, $inline[2][2]);
        $this->assertStringNotContainsString('window.ss', $body);
    }

    public function testBodyHasShellRootI18nScriptsAndOneModuleScript(): void
    {
        $body = $this->getShellBody();
        $this->assertSame(1, substr_count($body, '<div id="shell-root"></div>'));
        $this->assertGreaterThan(strpos($body, '<body'), strpos($body, '<div id="shell-root">'));
        $i18nPattern = '#<script src="[^"]*/_resources/vendor/silverstripe/admin/client/dist/js/i18n\.js[^"]*"></script>#';
        $langPattern = '#<script src="[^"]*/_resources/vendor/silverstripe/admin/client/lang/en\.js[^"]*"></script>#';
        $this->assertSame(1, preg_match_all($i18nPattern, $body, $i18n, PREG_OFFSET_CAPTURE));
        $this->assertSame(1, preg_match_all($langPattern, $body, $lang, PREG_OFFSET_CAPTURE));
        $this->assertSame(
            1,
            preg_match_all('#<script\b[^>]*\btype="module"[^>]*>(.*?)</script>#s', $body, $modules, PREG_OFFSET_CAPTURE)
        );
        $this->assertSame(self::BOOT_LINE, $modules[1][0][0]);
        $offsets = [
            strpos($body, '<div id="shell-root">'),
            $i18n[0][0][1],
            $lang[0][0][1],
            $modules[0][0][1],
            strpos($body, '</body>'),
        ];
        $sorted = $offsets;
        sort($sorted);
        $this->assertSame($sorted, $offsets);
        $this->assertSame(count($offsets), count(array_unique($offsets)));
    }

    public function testShellPageLoadsNoVendorBundleOrShellScripts(): void
    {
        $body = $this->getShellBody();
        $this->assertStringContainsString('<script type="importmap">', $body);
        $this->assertStringNotContainsString('vendor.js', $body);
        $this->assertStringNotContainsString('bundle.js', $body);
        $this->assertStringNotContainsString('shell.js', $body);
    }

    public function testJsonInPageEscapesTagsAndLeavesSlashesUnescaped(): void
    {
        Config::modify()->merge(UserInterface::class, 'modules', [
            'test-tag' => [
                'imports' => ['@test/</script>/' => 'silverstripe/admin:tests/php/ImportMapBuilderTest/lib/'],
            ],
        ]);
        $body = $this->getShellBody();
        preg_match('#<script type="importmap">(.*?)</script>#s', $body, $matches);
        $raw = $matches[1];
        $this->assertStringNotContainsString('<', $raw);
        $this->assertStringNotContainsString('>', $raw);
        $this->assertStringContainsString('\\u003C/script\\u003E', $raw);
        $this->assertStringContainsString(
            '"react":"' . Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/vendor/react.js?h=',
            $raw
        );
        $this->assertStringNotContainsString('\/', $raw);
        $this->assertArrayHasKey('@test/</script>/', json_decode($raw, true)['imports']);
    }

    public static function provideEveryAdminUrlAnswersWithTheShell(): array
    {
        return [
            'bare admin' => ['url' => 'admin'],
            'pages' => ['url' => 'admin/pages'],
            'asset show' => ['url' => 'admin/assets/show/1'],
            'settings' => ['url' => 'admin/settings'],
            'my profile' => ['url' => 'admin/myprofile'],
        ];
    }

    #[DataProvider('provideEveryAdminUrlAnswersWithTheShell')]
    public function testEveryAdminUrlAnswersWithTheShell(string $url): void
    {
        $this->logInWithPermission('ADMIN');
        $response = $this->get($url);
        $this->assertSame(200, $response->getStatusCode());
        $body = $response->getBody();
        $this->assertSame(1, substr_count($body, '<script type="importmap">'));
        $this->assertStringContainsString('<script type="module">' . self::BOOT_LINE . '</script>', $body);
    }

    public function testMemberWithoutSecurityAccessGetsTheShellAtMyProfile(): void
    {
        $this->logInWithPermission('CMS_ACCESS_CMSMain');
        $response = $this->get('admin/myprofile');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringContainsString('<script type="module">' . self::BOOT_LINE . '</script>', $response->getBody());
    }

    public function testLoggedOutRedirectsToLogin(): void
    {
        $this->logOut();
        $response = $this->get('admin/pages');
        $this->assertSame(302, $response->getStatusCode());
        $this->assertStringContainsString('Security/login?BackURL=%2Fadmin%2Fpages', $response->getHeader('Location'));
    }

    public function testUserWithoutCmsAccessIsRefused(): void
    {
        $this->logInWithPermission('SITETREE_VIEW_ALL');
        $response = $this->get('admin/pages');
        $this->assertSame(403, $response->getStatusCode());
        $this->assertStringNotContainsString('<script type="importmap">', $response->getBody());
    }

    public function testOneSectionPermissionIsEnoughCmsAccess(): void
    {
        $this->logInWithPermission('CMS_ACCESS_SecurityAdmin');
        $response = $this->get('admin/security');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(1, substr_count($response->getBody(), '<script type="importmap">'));
    }

    private function getShellBody(): string
    {
        $this->logInWithPermission('ADMIN');
        $response = $this->get('admin/pages');
        $this->assertSame(200, $response->getStatusCode());
        return $response->getBody();
    }

    private function parseImportMap(string $body): array
    {
        preg_match_all('#<script type="importmap">(.*?)</script>#s', $body, $matches);
        return json_decode($matches[1][0], true);
    }

    private function parseStylesheetLinks(string $body): array
    {
        $headEnd = strpos($body, '</head>');
        preg_match_all('#<link rel="stylesheet" href="([^"]*)"#', $body, $matches, PREG_OFFSET_CAPTURE);
        $links = [];
        foreach ($matches[1] as $index => [$href]) {
            $offset = $matches[0][$index][1];
            if ($offset < $headEnd) {
                $links[] = ['href' => htmlspecialchars_decode($href), 'offset' => $offset];
            }
        }
        return $links;
    }

    private function expectedUrl(string $file): string
    {
        $path = Director::baseFolder() . '/vendor/silverstripe/admin/' . $file;
        return Director::baseURL() . '_resources/vendor/silverstripe/admin/' . $file
            . '?h=' . substr(md5_file($path), 0, 12);
    }
}
