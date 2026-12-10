<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Forms\HTMLEditor\HTMLEditorConfig;
use SilverStripe\TinyMCE\TinyMCEConfig;
use SilverStripe\Versioned\Versioned;

class EditorMountTest extends ApiTestCase
{
    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = Page::create([
            'Title' => 'Editor Mount Page',
            'URLSegment' => 'editor-mount-page',
            'Content' => '<p>old</p>',
        ]);
        $page->write();
        $this->pageID = $page->ID;
    }

    public function testContentSchemaNamesTheTinyMceComponentFile(): void
    {
        $this->actAs('editor');
        $body = $this->schemaBody();
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'Content');
        $this->assertCount(1, $fields);
        $this->assertIsString($fields[0]['componentFile'] ?? null);
        $this->assertMatchesRegularExpression(
            '#/_resources/vendor/silverstripe/htmleditor-tinymce/client/dist/esm/HtmlEditorField\.js\?h=[0-9a-f]{12}$#',
            $fields[0]['componentFile']
        );
    }

    public function testContentStateCarriesTheTinyMceConfig(): void
    {
        $this->actAs('editor');
        $body = $this->schemaBody();
        $fields = $this->findFields($body['state']['fields'] ?? [], 'Content');
        $this->assertCount(1, $fields);
        $data = $fields[0]['data'] ?? [];
        $this->assertIsString($data['attributes']['data-config'] ?? null);
        $config = json_decode($data['attributes']['data-config'], true);
        $this->assertIsArray($config);
        $this->assertIsString($config['baseURL'] ?? null);
        $this->assertStringEndsWith('vendor/silverstripe/htmleditor-tinymce/client/dist/tinymce', $config['baseURL']);
        $this->assertIsString($data['editorjs'] ?? null);
        $this->assertNotSame('', $data['editorjs']);
    }

    public function testPatchOfContentIsSanitisedUnderTinyMceConfig(): void
    {
        $this->actAs('editor');
        $this->assertInstanceOf(TinyMCEConfig::class, HTMLEditorConfig::get('cms'));
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['Content' => '<p>a</p><script>b</script>']);
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertStringNotContainsString('<script', $body['Content']);
        $draft = Versioned::get_by_stage(SiteTree::class, Versioned::DRAFT)->byID($this->pageID);
        $this->assertSame('<p>a</p>', $draft->Content);
    }

    private function schemaBody(): array
    {
        $response = $this->apiGet(
            "cms/pages/{$this->pageID}/schema",
            [],
            ['X-Formschema-Request' => 'schema,state']
        );
        $this->assertSame(200, $response->getStatusCode());
        return json_decode($response->getBody(), true);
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
