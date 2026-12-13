<?php

namespace SilverStripe\Admin\Tests;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\ImportMapBuilder;
use SilverStripe\Admin\UserInterface;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\SapphireTest;

class ImportMapBuilderTest extends SapphireTest
{
    protected $usesDatabase = false;

    private const FIXTURE_RESOURCE = 'silverstripe/admin:tests/php/ImportMapBuilderTest/';

    private const FIXTURE_PROJECT_PATH = 'vendor/silverstripe/admin/tests/php/ImportMapBuilderTest/';

    private const CORE_SPECIFIERS = [
        'react',
        'react-dom',
        'react-dom/client',
        'react/jsx-runtime',
        'prop-types',
        'react-router-dom',
        '@silverstripe/admin',
    ];

    public function testBuildListsCoreSpecifiersFirstWithNoModuleEntries(): void
    {
        Config::modify()->set(UserInterface::class, 'modules', []);
        $result = ImportMapBuilder::create()->build();
        $this->assertSame(['imports'], array_keys($result));
        $this->assertSame(self::CORE_SPECIFIERS, array_keys($result['imports']));
    }

    public static function provideBuildCoreEntryUrl(): array
    {
        return [
            'react' => [
                'specifier' => 'react',
                'file' => 'client/dist/esm/vendor/react.js',
            ],
            'react-dom' => [
                'specifier' => 'react-dom',
                'file' => 'client/dist/esm/vendor/react-dom.js',
            ],
            'react-dom/client' => [
                'specifier' => 'react-dom/client',
                'file' => 'client/dist/esm/vendor/react-dom-client.js',
            ],
            'react/jsx-runtime' => [
                'specifier' => 'react/jsx-runtime',
                'file' => 'client/dist/esm/vendor/jsx-runtime.js',
            ],
            'prop-types' => [
                'specifier' => 'prop-types',
                'file' => 'client/dist/esm/vendor/prop-types.js',
            ],
            'react-router-dom' => [
                'specifier' => 'react-router-dom',
                'file' => 'client/dist/esm/vendor/react-router-dom.js',
            ],
            '@silverstripe/admin' => [
                'specifier' => '@silverstripe/admin',
                'file' => 'client/dist/esm/library.js',
            ],
        ];
    }

    #[DataProvider('provideBuildCoreEntryUrl')]
    public function testBuildCoreEntryUrl(string $specifier, string $file): void
    {
        Config::modify()->set(UserInterface::class, 'modules', []);
        $url = ImportMapBuilder::create()->build()['imports'][$specifier];
        $this->assertSame($this->expectedUrl($file), $url);
        $this->assertMatchesRegularExpression('#\?h=[0-9a-f]{12}$#', $url);
    }

    public function testBuildAddsModuleImportsAfterCoreEntriesInConfigOrder(): void
    {
        Config::modify()->set(UserInterface::class, 'modules', [
            'test-a' => [
                'imports' => ['@test/a' => self::FIXTURE_RESOURCE . 'module.js'],
            ],
            'test-b' => [
                'css' => self::FIXTURE_RESOURCE . 'styles.css',
                'imports' => ['@test/b/' => self::FIXTURE_RESOURCE . 'lib/'],
            ],
        ]);
        $result = ImportMapBuilder::create()->build();
        $this->assertSame(
            [...self::CORE_SPECIFIERS, '@test/a', '@test/b/'],
            array_keys($result['imports'])
        );
        $this->assertSame(
            $this->expectedUrl('tests/php/ImportMapBuilderTest/module.js'),
            $result['imports']['@test/a']
        );
        $this->assertCount(9, $result['imports']);
    }

    public function testUrlForPrefixEntryEndsInSlashWithNoQueryString(): void
    {
        $url = ImportMapBuilder::create()->urlFor(self::FIXTURE_RESOURCE . 'lib/');
        $this->assertSame(
            Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/ImportMapBuilderTest/lib/',
            $url
        );
    }

    public static function provideUrlForProjectPath(): array
    {
        return [
            'project file' => [
                'resource' => self::FIXTURE_PROJECT_PATH . 'module.js',
                'isDirectory' => false,
            ],
            'project directory' => [
                'resource' => self::FIXTURE_PROJECT_PATH . 'lib/',
                'isDirectory' => true,
            ],
        ];
    }

    #[DataProvider('provideUrlForProjectPath')]
    public function testUrlForProjectPath(string $resource, bool $isDirectory): void
    {
        $expected = Director::baseURL() . '_resources/' . $resource;
        if (!$isDirectory) {
            $expected .= '?h=' . substr(md5_file(Director::baseFolder() . '/' . $resource), 0, 12);
        }
        $this->assertSame($expected, ImportMapBuilder::create()->urlFor($resource));
    }

    public static function provideBuildThrowsWhenModuleRedefinesCoreSpecifier(): array
    {
        return [
            'react' => ['specifier' => 'react'],
            'admin library' => ['specifier' => '@silverstripe/admin'],
        ];
    }

    #[DataProvider('provideBuildThrowsWhenModuleRedefinesCoreSpecifier')]
    public function testBuildThrowsWhenModuleRedefinesCoreSpecifier(string $specifier): void
    {
        Config::modify()->set(UserInterface::class, 'modules', [
            'bad-module' => [
                'imports' => [$specifier => self::FIXTURE_RESOURCE . 'module.js'],
            ],
        ]);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessageMatches('/bad-module/');
        ImportMapBuilder::create()->build();
    }

    public function testBuildThrowsWhenTwoModulesAddTheSameSpecifier(): void
    {
        Config::modify()->set(UserInterface::class, 'modules', [
            'module-a' => [
                'imports' => ['@test/shared' => self::FIXTURE_RESOURCE . 'module.js'],
            ],
            'module-b' => [
                'imports' => ['@test/shared' => self::FIXTURE_RESOURCE . 'other.js'],
            ],
        ]);
        $message = null;
        try {
            ImportMapBuilder::create()->build();
        } catch (LogicException $exception) {
            $message = $exception->getMessage();
        }
        $this->assertNotNull($message);
        $this->assertStringContainsString('module-a', $message);
        $this->assertStringContainsString('module-b', $message);
    }

    public static function provideUrlForThrowsWhenFileIsMissing(): array
    {
        return [
            'module resource' => ['resource' => self::FIXTURE_RESOURCE . 'missing.js'],
            'project path' => ['resource' => self::FIXTURE_PROJECT_PATH . 'missing.js'],
        ];
    }

    #[DataProvider('provideUrlForThrowsWhenFileIsMissing')]
    public function testUrlForThrowsWhenFileIsMissing(string $resource): void
    {
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage($resource);
        ImportMapBuilder::create()->urlFor($resource);
    }

    private function expectedUrl(string $file): string
    {
        $path = Director::baseFolder() . '/vendor/silverstripe/admin/' . $file;
        return Director::baseURL() . '_resources/vendor/silverstripe/admin/' . $file
            . '?h=' . substr(md5_file($path), 0, 12);
    }
}
