<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use RecursiveDirectoryIterator;
use RecursiveIteratorIterator;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\LinkField\Form\MultiLinkField;
use SilverStripe\LinkField\Models\EmailLink;
use SilverStripe\LinkField\Models\ExternalLink;
use SilverStripe\LinkField\Models\FileLink;
use SilverStripe\LinkField\Models\Link;
use SilverStripe\LinkField\Models\PhoneLink;
use SilverStripe\LinkField\Models\SiteTreeLink;

class LinkFieldRegistryTest extends ApiTestCase
{
    private const HASH = '\?h=[0-9a-f]{12}$';

    private const LINKFIELD_ESM = '#/_resources/vendor/silverstripe/linkfield/client/dist/esm/';

    protected $autoFollowRedirection = false;

    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = Page::create([
            'Title' => 'Link Registry Page',
            'URLSegment' => 'link-registry-page',
        ]);
        $page->write();
        $this->pageID = $page->ID;
    }

    public function testPageSchemaLinkFieldNamesLinkfieldEditorFile(): void
    {
        $this->actAs('editor');
        $field = $this->linkField();
        $this->assertIsString($field['componentFile'] ?? null);
        $this->assertMatchesRegularExpression(
            LinkFieldRegistryTest::LINKFIELD_ESM . 'LinkField\.js' . LinkFieldRegistryTest::HASH . '#',
            $field['componentFile']
        );
        $this->assertSame('LinkField', $field['component']);
    }

    public function testEveryTypeNamesItsLinkClass(): void
    {
        $this->actAs('editor');
        $types = $this->linkField()['types'] ?? null;
        $this->assertIsArray($types);
        $this->assertNotEmpty($types);
        foreach ($types as $key => $type) {
            $this->assertIsString($type['className'] ?? null);
            $this->assertTrue(class_exists($type['className']));
            $this->assertTrue(is_subclass_of($type['className'], Link::class));
            $this->assertSame($key, Injector::inst()->get($type['className'])->getShortCode());
        }
        $this->assertSame(SiteTreeLink::class, $types['sitetree']['className'] ?? null);
        $this->assertSame(ExternalLink::class, $types['external']['className'] ?? null);
        $this->assertSame(EmailLink::class, $types['email']['className'] ?? null);
        $this->assertSame(PhoneLink::class, $types['phone']['className'] ?? null);
        $this->assertSame(FileLink::class, $types['file']['className'] ?? null);
    }

    public static function provideCoreTypeComponentFile(): array
    {
        return [
            'sitetree shares the summary file' => [
                'type' => 'sitetree',
                'file' => 'LinkSummary',
            ],
            'external shares the summary file' => [
                'type' => 'external',
                'file' => 'LinkSummary',
            ],
            'phone shares the summary file' => [
                'type' => 'phone',
                'file' => 'LinkSummary',
            ],
            'file shares the summary file' => [
                'type' => 'file',
                'file' => 'LinkSummary',
            ],
            'email has its own summary file' => [
                'type' => 'email',
                'file' => 'EmailLinkSummary',
            ],
        ];
    }

    #[DataProvider('provideCoreTypeComponentFile')]
    public function testCoreTypeComponentFile(string $type, string $file): void
    {
        $this->actAs('editor');
        $types = $this->linkField()['types'] ?? [];
        $this->assertIsString($types[$type]['componentFile'] ?? null);
        $this->assertMatchesRegularExpression(
            LinkFieldRegistryTest::LINKFIELD_ESM . $file . '\.js' . LinkFieldRegistryTest::HASH . '#',
            $types[$type]['componentFile']
        );
    }

    public function testAdminClientSourceNamesNoLinkField(): void
    {
        $root = dirname(__DIR__, 3) . '/client/src';
        $offenders = [];
        $files = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($root, RecursiveDirectoryIterator::SKIP_DOTS));
        foreach ($files as $file) {
            if (!$file->isFile()) {
                continue;
            }
            $relativePath = substr($file->getPathname(), strlen($root) + 1);
            if (str_contains($file->getFilename(), 'LinkField') || str_contains(file_get_contents($file->getPathname()), 'LinkField')) {
                $offenders[] = $relativePath;
            }
        }
        sort($offenders);
        $this->assertSame([], $offenders);
    }

    public function testMultiLinkFieldResolvesToEditorFile(): void
    {
        $file = ComponentRegistry::create()->resolveField(MultiLinkField::create('Links', 'Links'), null);
        $this->assertIsString($file);
        $this->assertMatchesRegularExpression(
            LinkFieldRegistryTest::LINKFIELD_ESM . 'LinkField\.js' . LinkFieldRegistryTest::HASH . '#',
            $file
        );
    }

    public function testProjectLinkClassWithoutEntryKeepsClassNameOnly(): void
    {
        $this->actAs('editor');
        $types = $this->linkField()['types'] ?? [];
        $this->assertSame('MyLink', $types['my']['className'] ?? null);
        $this->assertArrayNotHasKey('componentFile', $types['my']);
    }

    private function linkField(): array
    {
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema", [], ['X-Formschema-Request' => 'schema']);
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'FooterLinkID');
        $this->assertCount(1, $fields);
        return $fields[0];
    }

    private function findFields(array $fields, string $name): array
    {
        $found = [];
        foreach ($fields as $field) {
            if (($field['name'] ?? null) === $name) {
                $found[] = $field;
            }
            $found = array_merge($found, $this->findFields($field['children'] ?? [], $name));
        }
        return $found;
    }
}
