<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;

class ComponentRegistryTest extends ApiTestCase
{
    private const HASH = '\?h=[0-9a-f]{12}$';

    protected $autoFollowRedirection = false;

    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = Page::create([
            'Title' => 'Registry Test Page',
            'URLSegment' => 'registry-test-page',
        ]);
        $page->write();
        $this->pageID = $page->ID;
    }

    public static function provideSchemaComponentFile(): array
    {
        return [
            'project field class gets its own file' => [
                'role' => 'editor',
                'path' => 'cms/pages/%d/schema',
                'name' => 'PocColour',
                'pattern' => '#/_resources/app/client/dist/ColourSwatchField\.js' . ComponentRegistryTest::HASH . '#',
            ],
            'core TextField gets the core file' => [
                'role' => 'editor',
                'path' => 'cms/pages/%d/schema',
                'name' => 'Title',
                'pattern' => '#/_resources/vendor/silverstripe/admin/client/dist/esm/fields/TextField\.js' . ComponentRegistryTest::HASH . '#',
            ],
            'HTMLEditorField gets the TinyMCE file, not the TextareaField file' => [
                'role' => 'editor',
                'path' => 'cms/pages/%d/schema',
                'name' => 'Content',
                'pattern' => '#/_resources/vendor/silverstripe/htmleditor-tinymce/client/dist/esm/HtmlEditorField\.js' . ComponentRegistryTest::HASH . '#',
            ],
            'TextField within SiteConfig gets the within file' => [
                'role' => 'admin',
                'path' => 'siteconfig/site-config/schema',
                'name' => 'Title',
                'pattern' => '#/_resources/app/client/dist/FancyTextField\.js' . ComponentRegistryTest::HASH . '#',
            ],
        ];
    }

    #[DataProvider('provideSchemaComponentFile')]
    public function testSchemaComponentFile(string $role, string $path, string $name, string $pattern): void
    {
        $this->actAs($role);
        $field = $this->schemaField(sprintf($path, $this->pageID), $name);
        $this->assertIsString($field['componentFile'] ?? null);
        $this->assertMatchesRegularExpression($pattern, $field['componentFile']);
    }

    public function testTextFieldKeepsNullComponent(): void
    {
        $this->actAs('editor');
        $field = $this->schemaField("cms/pages/{$this->pageID}/schema", 'Title');
        $this->assertArrayHasKey('componentFile', $field);
        $this->assertNull($field['component']);
    }

    public static function provideSchemaFieldHasNoComponentFile(): array
    {
        return [
            'SiteTreeURLSegmentField does not resolve to the TextField file' => ['name' => 'URLSegment'],
        ];
    }

    #[DataProvider('provideSchemaFieldHasNoComponentFile')]
    public function testSchemaFieldHasNoComponentFile(string $name): void
    {
        $this->actAs('editor');
        $field = $this->schemaField("cms/pages/{$this->pageID}/schema", $name);
        $this->assertArrayNotHasKey('componentFile', $field);
    }

    public function testMenuSectionHasComponentFile(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('admin/menu');
        $this->assertSame(200, $response->getStatusCode());
        $matches = array_values(array_filter(
            $this->menuItems($response),
            fn (array $item) => str_ends_with(rtrim($item['url'], '/'), 'admin/extension-seams')
        ));
        $this->assertCount(1, $matches);
        $this->assertIsString($matches[0]['componentFile'] ?? null);
        $this->assertMatchesRegularExpression(
            '#/_resources/app/client/dist/ExtensionSeamsSection\.js' . ComponentRegistryTest::HASH . '#',
            $matches[0]['componentFile']
        );
    }

    public function testMenuSectionWithoutEntryHasNoComponentFile(): void
    {
        $this->actAs('admin');
        $items = $this->menuItems($this->apiGet('admin/menu'));
        $this->assertArrayHasKey('SilverStripe-CMS-Controllers-CMSMain', $items);
        $this->assertArrayNotHasKey('componentFile', $items['SilverStripe-CMS-Controllers-CMSMain']);
    }

    public function testBootPayloadRegistryCarriesConfiguredProjectClass(): void
    {
        $this->actAs('editor');
        $response = $this->get('admin/pages');
        $this->assertSame(200, $response->getStatusCode());
        $payload = $this->bootPayload($response->getBody());
        $this->assertIsArray($payload['registry'] ?? null);
        $this->assertArrayHasKey('App\\Forms\\ColourSwatchField', $payload['registry']);
        $this->assertMatchesRegularExpression(
            '#/_resources/app/client/dist/ColourSwatchField\.js' . ComponentRegistryTest::HASH . '#',
            $payload['registry']['App\\Forms\\ColourSwatchField']
        );
    }

    public static function provideBadEntryThrows(): array
    {
        return [
            'missing file' => [
                'key' => 'SilverStripe\\Forms\\CheckboxSetField',
                'component' => 'app/client/dist/DoesNotExist.js',
                'messagePattern' => '#app/client/dist/DoesNotExist\.js#',
            ],
            'key that is not a class' => [
                'key' => 'App\\NotAClass',
                'component' => 'silverstripe/admin:client/dist/esm/admin.js',
                'messagePattern' => '#App\\\\NotAClass#',
            ],
        ];
    }

    #[DataProvider('provideBadEntryThrows')]
    public function testBadEntryThrows(string $key, string $component, string $messagePattern): void
    {
        Config::modify()->set(ComponentRegistry::class, $key, ['component' => $component]);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessageMatches($messagePattern);
        ComponentRegistry::create()->getBootRegistry();
    }

    private function schemaField(string $path, string $name): array
    {
        $response = $this->apiGet($path, [], ['X-Formschema-Request' => 'schema']);
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $fields = $this->findFields($body['schema']['fields'] ?? [], $name);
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

    private function menuItems(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        $this->assertIsArray($body['items'] ?? null);
        return array_column($body['items'], null, 'code');
    }

    private function bootPayload(string $body): array
    {
        preg_match('#<script type="application/json" id="ss-boot">(.*?)</script>#s', $body, $matches);
        return json_decode($matches[1] ?? 'null', true) ?? [];
    }
}
