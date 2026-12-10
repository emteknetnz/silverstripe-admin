<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\Admin\Tests\Api\EditorLinksTest\PhoneLinkMenuExtension;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\TinyMCE\TinyMCEConfig;
use SilverStripe\Versioned\Versioned;

class EditorLinksTest extends ApiTestCase
{
    private int $pageID = 0;

    private int $targetID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = Page::create([
            'Title' => 'Editor Links Page',
            'URLSegment' => 'editor-links-page',
            'Content' => '<p>old</p>',
        ]);
        $page->write();
        $this->pageID = $page->ID;
        $target = Page::create([
            'Title' => 'Link Target',
            'URLSegment' => 'link-target',
        ]);
        $target->write();
        $this->targetID = $target->ID;
    }

    public function testContentStateCarriesTheDefaultLinkMenu(): void
    {
        $this->actAs('editor');
        $fields = $this->findFields($this->schemaBody()['state']['fields'] ?? [], 'Content');
        $this->assertCount(1, $fields);
        $this->assertSame(
            [
                ['name' => 'internal', 'title' => 'Page on this site', 'form' => 'editor-internal-link'],
                ['name' => 'external', 'title' => 'Link to external URL', 'form' => 'editor-external-link'],
                ['name' => 'email', 'title' => 'Link to email address', 'form' => 'editor-email-link'],
            ],
            $fields[0]['data']['linkMenu'] ?? null
        );
    }

    public function testEveryLinkMenuFormAnswersItsSchemaRoute(): void
    {
        $this->actAs('editor');
        $fields = $this->findFields($this->schemaBody()['state']['fields'] ?? [], 'Content');
        $menu = $fields[0]['data']['linkMenu'] ?? [];
        $this->assertCount(3, $menu);
        foreach ($menu as $item) {
            $response = $this->apiGet("admin/forms/{$item['form']}/schema", [], ['X-Formschema-Request' => 'schema']);
            $this->assertSame(200, $response->getStatusCode());
            $body = json_decode($response->getBody(), true);
            $this->assertSame('ApiForm_forms_' . $item['form'], $body['schema']['name']);
        }
    }

    public function testUpdateLinkMenuExtensionAppendsAnItem(): void
    {
        TinyMCEConfig::add_extension(PhoneLinkMenuExtension::class);
        $menu = TinyMCEConfig::create()->getConfigSchemaData()['linkMenu'];
        $this->assertSame(['internal', 'external', 'email', 'phone'], array_column($menu, 'name'));
        $this->assertSame(
            ['name' => 'phone', 'title' => 'Link to phone number', 'form' => 'editor-phone-link'],
            $menu[3]
        );
    }

    public function testInternalLinkFormValidatesAPageID(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('admin/forms/editor-internal-link:validate', ['PageID' => $this->targetID]);
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertEquals($this->targetID, $body['values']['PageID']);
        $this->assertArrayNotHasKey('status', $body);
    }

    public function testPatchOfContentKeepsTheSitetreeLinkShortCode(): void
    {
        $this->actAs('editor');
        $html = '<p><a href="[sitetree_link,id=' . $this->targetID . ']">x</a></p>';
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['Content' => $html]);
        $this->assertSame(200, $response->getStatusCode());
        $draft = Versioned::get_by_stage(SiteTree::class, Versioned::DRAFT)->byID($this->pageID);
        $this->assertSame($html, $draft->Content);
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
