<?php

namespace SilverStripe\Admin\Tests\Checks;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Fields\UnsupportedField;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\Assets\Image;
use SilverStripe\Versioned\Versioned;

class StubCountRulesTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(StubCountRulesTest::class);
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    public static function provideFindStubs(): array
    {
        $hidden = ['name' => 'ID', 'schemaType' => 'Hidden', 'component' => null];
        $preview = ['name' => 'Preview', 'schemaType' => 'Custom'];
        $root = fn (array ...$children) => ['name' => 'Root', 'schemaType' => 'Structural', 'children' => $children];
        return [
            'a hidden leaf is no stub' => [
                'fields' => [
                    $hidden,
                    ['name' => 'Preview', 'schemaType' => 'Custom', 'component' => 'PreviewImageField'],
                ],
                'expected' => ['Preview'],
            ],
            'a leaf with no componentFile is a stub, and one with a componentFile is not' => [
                'fields' => [
                    ['name' => 'Title', 'schemaType' => 'Text', 'componentFile' => '/_resources/TextField.js'],
                    ['name' => 'UsedOnTable', 'schemaType' => 'Custom'],
                ],
                'expected' => ['UsedOnTable'],
            ],
            'a nested stub is found, and its containers are not stubs' => [
                'fields' => [
                    $root([
                        'name' => 'Main',
                        'schemaType' => 'Structural',
                        'children' => [['name' => 'Deep', 'schemaType' => 'Custom'], $hidden],
                    ]),
                ],
                'expected' => ['Deep'],
            ],
            'the same name twice counts once' => [
                'fields' => [$preview, $root($preview), ['name' => 'Usage', 'schemaType' => 'Custom']],
                'expected' => ['Preview', 'Usage'],
            ],
        ];
    }

    #[DataProvider('provideFindStubs')]
    public function testFindStubs(array $fields, array $expected): void
    {
        $this->assertSame($expected, StubCount::findStubs($fields));
    }

    public function testAFieldThatRendersTheUnsupportedComponentIsAStub(): void
    {
        $file = ComponentRegistry::singleton()->resolveClass(UnsupportedField::class);
        $this->assertNotNull($file);
        $field = ['name' => 'Odd', 'schemaType' => 'Custom', 'componentFile' => $file];
        $this->assertSame(['Odd'], StubCount::findStubs([$field]));
    }

    public function testTheCountReadsBothFormsOfAFolderAFileAndAnImage(): void
    {
        $this->excludeTestOnlySubclasses();
        $this->actAs('administrator');
        $urls = StubCount::createFormUrls()['assets/files'];
        $classNames = ['' => [], 'file-editor' => []];
        $pattern = '#^/admin/api/assets/files/(\d+)/schema(?:\?variant=(.+))?$#';
        foreach ($urls as $url) {
            $this->assertSame(1, preg_match($pattern, $url, $matches));
            $record = Versioned::get_by_stage(File::class, Versioned::DRAFT)->byID($matches[1]);
            $classNames[$matches[2] ?? ''][] = $record?->ClassName;
        }
        foreach (['', 'file-editor'] as $variant) {
            $found = array_values(array_unique($classNames[$variant]));
            sort($found);
            $this->assertSame([File::class, Folder::class, Image::class], $found);
        }
    }

    public function testTheCountReadsEveryVariantOfEachServedClass(): void
    {
        $this->excludeTestOnlySubclasses();
        $this->actAs('administrator');
        $urls = StubCount::createFormUrls();
        $served = ResourceRegistry::singleton()->getServedClasses();
        $addresses = array_keys($urls);
        sort($addresses);
        $servedAddresses = array_keys($served);
        sort($servedAddresses);
        $this->assertSame($servedAddresses, $addresses);
        foreach ($served as $address => $entry) {
            $found = [];
            foreach ($urls[$address] as $url) {
                parse_str((string) parse_url($url, PHP_URL_QUERY), $query);
                $found[] = $query['variant'] ?? '';
            }
            $found = array_values(array_unique($found));
            sort($found);
            $expected = array_merge([''], array_keys($entry->getVariants()));
            sort($expected);
            $this->assertSame($expected, $found);
        }
        $this->assertNotEmpty(preg_grep('#/schema\?variant=settings$#', $urls['cms/pages']));
        $this->assertSame(['/admin/api/siteconfig/site-config/schema'], $urls['siteconfig/site-config']);
    }
}
