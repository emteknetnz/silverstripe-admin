<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\CMS\Model\VirtualPage;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Versioned\Versioned;

class TreePickerTest extends ApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Versioned::set_stage(Versioned::DRAFT);
    }

    public function testVirtualPageSchemaMarksCopyContentFromIDAsSingleTreePicker(): void
    {
        $virtual = VirtualPage::create(['Title' => 'Virtual page', 'URLSegment' => 'virtual-page']);
        $virtual->write();
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$virtual->ID}/schema");
        $body = $this->decode($response);
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'CopyContentFromID');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $fields);
        $picker = $fields[0]['data']['picker'] ?? [];
        $this->assertSame('ApiTreePicker', $fields[0]['component'] ?? null);
        $this->assertSame('tree', $picker['kind'] ?? null);
        $this->assertStringEndsWith('/admin/api/cms/pages', $picker['list'] ?? '');
        $this->assertArrayNotHasKey('multiple', $picker);
        $this->assertArrayNotHasKey('context', $picker);
    }

    public function testPageSchemaMarksRelatedPagesAsMultipleTreePicker(): void
    {
        $owner = Page::create(['Title' => 'Owner', 'URLSegment' => 'owner']);
        $owner->write();
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$owner->ID}/schema");
        $body = $this->decode($response);
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'RelatedPages');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $fields);
        $picker = $fields[0]['data']['picker'] ?? [];
        $this->assertSame('ApiTreePicker', $fields[0]['component'] ?? null);
        $this->assertSame('tree', $picker['kind'] ?? null);
        $this->assertTrue($picker['multiple'] ?? null);
        $this->assertStringEndsWith('/admin/api/cms/pages', $picker['list'] ?? '');
        $this->assertArrayNotHasKey('context', $picker);
    }

    public function testPatchOfTwoIDsToRelatedPagesSavesBoth(): void
    {
        $owner = Page::create(['Title' => 'Owner', 'URLSegment' => 'owner']);
        $owner->write();
        $first = Page::create(['Title' => 'First target', 'URLSegment' => 'first-target']);
        $first->write();
        $second = Page::create(['Title' => 'Second target', 'URLSegment' => 'second-target']);
        $second->write();
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$owner->ID}", ['RelatedPages' => [$first->ID, $second->ID]]);
        $this->assertSame(200, $response->getStatusCode());
        Versioned::set_stage(Versioned::DRAFT);
        $saved = array_map('intval', Page::get()->byID($owner->ID)->RelatedPages()->column('ID'));
        sort($saved);
        $expected = [(int) $first->ID, (int) $second->ID];
        sort($expected);
        $this->assertSame($expected, $saved);
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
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
