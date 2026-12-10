<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use SilverStripe\Admin\UserInterface;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Manifest\ModuleResourceLoader;

class ThemingTest extends ApiTestCase
{
    private const SHELL_CSS = 'silverstripe/admin:client/dist/esm/shell.css';

    private const THEME_FOLDER = '/app/client/theme/';

    protected $autoFollowRedirection = false;

    public function testShellPageLinksShellCssOnceWithContentHash(): void
    {
        $this->assertSame(
            ThemingTest::SHELL_CSS,
            UserInterface::config()->get('modules')['admin']['css'] ?? null
        );
        $body = $this->shellPage();
        $links = $this->stylesheetLinks($body, 'client/dist/esm/shell.css');
        $this->assertCount(1, $links);
        $href = htmlspecialchars_decode($links[0][0]);
        $this->assertSame($this->expectedUrl(ThemingTest::SHELL_CSS), $href);
        $this->assertMatchesRegularExpression('#/client/dist/esm/shell\.css\?h=[0-9a-f]{12}$#', $href);
        $this->assertLessThan(strpos($body, '</head>'), $links[0][1]);
    }

    public function testBundleCssComesAfterModulepreloadAndBeforeShellCssAndBootPayload(): void
    {
        $body = $this->shellPage();
        $bundle = $this->stylesheetLinks($body, 'client/dist/styles/bundle.css');
        $shell = $this->stylesheetLinks($body, 'client/dist/esm/shell.css');
        $this->assertCount(1, $bundle);
        $this->assertCount(1, $shell);
        $preload = strpos($body, '<link rel="modulepreload"');
        $boot = strpos($body, 'id="ss-boot"');
        $this->assertIsInt($preload);
        $this->assertIsInt($boot);
        $this->assertLessThan($bundle[0][1], $preload);
        $this->assertLessThan($shell[0][1], $bundle[0][1]);
        $this->assertLessThan($boot, $shell[0][1]);
        foreach ($this->allStylesheetLinks($body) as [$href, $offset]) {
            if (!str_contains($href, 'client/dist/styles/bundle.css')) {
                $this->assertGreaterThan($bundle[0][1], $offset);
            }
        }
    }

    public function testAdminSheetIsFirstModuleSheetAndProjectThemeComesAfterIt(): void
    {
        $modules = UserInterface::config()->get('modules');
        $this->assertSame('admin', array_key_first($modules));
        $this->assertSame('app/client/theme/admin-theme.css', $modules['app-theme']['css'] ?? null);
        $body = $this->shellPage();
        $theme = $this->stylesheetLinks($body, '_resources/app/client/theme/admin-theme.css');
        $shell = $this->stylesheetLinks($body, 'client/dist/esm/shell.css');
        $this->assertCount(1, $theme);
        $this->assertCount(1, $shell);
        $this->assertSame(1, preg_match(
            '#/_resources/app/client/theme/admin-theme\.css\?h=([0-9a-f]{12})$#',
            htmlspecialchars_decode($theme[0][0]),
            $matches
        ));
        $this->assertSame(
            substr(md5_file(Director::baseFolder() . '/app/client/theme/admin-theme.css'), 0, 12),
            $matches[1]
        );
        $this->assertGreaterThan($shell[0][1], $theme[0][1]);
        foreach ($this->allStylesheetLinks($body) as [$href, $offset]) {
            $isShellOrBundle = str_contains($href, 'client/dist/esm/shell.css')
                || str_contains($href, 'client/dist/styles/bundle.css');
            if (!$isShellOrBundle) {
                $this->assertGreaterThan($shell[0][1], $offset);
            }
        }
    }

    public function testProjectTokenSheetIsServedAsWrittenWithNoBuild(): void
    {
        $source = Director::baseFolder() . ThemingTest::THEME_FOLDER . 'admin-theme.css';
        $public = Director::baseFolder() . '/public/_resources' . ThemingTest::THEME_FOLDER . 'admin-theme.css';
        $this->assertFileExists($source);
        $css = file_get_contents($source);
        $this->assertStringContainsString('--ss-color-brand: #1d3557', $css);
        $this->assertStringContainsString('--ss-color-primary: #457b9d', $css);
        $this->assertStringContainsString('--ss-font-family-base: Georgia, serif', $css);
        $this->assertTrue(is_file($public));
        $this->assertSame(md5_file($source), md5_file($public));
    }

    public function testModuleStylesheetWithMissingFileStopsShellPage(): void
    {
        Config::modify()->set(UserInterface::class, 'modules', [
            'broken-theme' => ['css' => 'silverstripe/admin:client/dist/esm/no-such-theme.css'],
        ]);
        $this->actAs('admin');
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage(
            'The module file silverstripe/admin:client/dist/esm/no-such-theme.css does not exist'
        );
        $this->get('admin/pages');
    }

    private function shellPage(): string
    {
        $this->actAs('admin');
        $response = $this->get('admin/pages');
        $this->assertSame(200, $response->getStatusCode());
        return $response->getBody();
    }

    private function allStylesheetLinks(string $body): array
    {
        preg_match_all('#<link rel="stylesheet" href="([^"]*)"#', $body, $matches, PREG_OFFSET_CAPTURE);
        $links = [];
        foreach ($matches[1] as [$href, $offset]) {
            $links[] = [htmlspecialchars_decode($href), $offset];
        }
        return $links;
    }

    private function stylesheetLinks(string $body, string $needle): array
    {
        return array_values(array_filter(
            $this->allStylesheetLinks($body),
            fn (array $link) => str_contains($link[0], $needle)
        ));
    }

    private function expectedUrl(string $resource): string
    {
        $resolved = ModuleResourceLoader::singleton()->resolveResource($resource);
        return strtok($resolved->getURL(), '?') . '?h=' . substr(md5_file($resolved->getPath()), 0, 12);
    }
}
