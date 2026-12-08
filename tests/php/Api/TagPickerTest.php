<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\TagPickerTest\TagItem;
use SilverStripe\Admin\Tests\Api\TagPickerTest\TagPost;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;

class TagPickerTest extends ApiTestCase
{
    protected static $extra_dataobjects = [
        TagPost::class,
        TagItem::class,
    ];

    private int $postID = 0;

    private int $redID = 0;

    private int $greenID = 0;

    private int $blueID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->merge(ResourceRegistry::class, 'served_classes', [
            ['class' => TagPost::class, 'module' => 'tag-test', 'name' => 'tag-posts'],
            ['class' => TagItem::class, 'module' => 'tag-test', 'name' => 'tag-items'],
        ]);
        $red = TagItem::create(['Title' => 'Red']);
        $red->write();
        $this->redID = $red->ID;
        $green = TagItem::create(['Title' => 'Green']);
        $green->write();
        $this->greenID = $green->ID;
        $blue = TagItem::create(['Title' => 'Blue']);
        $blue->write();
        $this->blueID = $blue->ID;
        $post = TagPost::create(['Title' => 'First post']);
        $post->write();
        $post->Tags()->add($red);
        $this->postID = $post->ID;
    }

    public function testRecordSchemaMarksTagFieldAsListPickerWithCreate(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("tag-test/tag-posts/{$this->postID}/schema");
        $body = $this->decode($response);
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'Tags');
        $stateEntries = $this->findFields($body['state']['fields'] ?? [], 'Tags');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $fields);
        $this->assertCount(1, $stateEntries);
        $field = $fields[0];
        $picker = $field['data']['picker'] ?? [];
        $this->assertSame('ApiMultiPicker', $field['component'] ?? null);
        $this->assertSame('list', $picker['kind'] ?? null);
        $this->assertTrue($picker['multiple'] ?? null);
        $this->assertTrue($picker['create'] ?? null);
        $this->assertStringEndsWith('/admin/api/tag-test/tag-items', $picker['list'] ?? '');
        $this->assertSame("tag-test/tag-posts/{$this->postID}", $picker['context']['record'] ?? null);
        $this->assertSame('Tags', $picker['context']['relation'] ?? null);
        $this->assertIsString($picker['context']['variant'] ?? null);
        $this->assertSame([['ID' => $this->redID, 'Title' => 'Red']], $picker['selected'] ?? null);
        $this->assertArrayNotHasKey('optionUrl', $field);
        foreach (['options', 'optionUrl', 'creatable', 'value'] as $key) {
            $this->assertArrayNotHasKey($key, $field['data']);
        }
        $this->assertSame([$this->redID], $stateEntries[0]['value'] ?? null);
        $this->assertArrayNotHasKey('optionUrl', $stateEntries[0]);
        $this->assertArrayNotHasKey('creatable', $stateEntries[0]);
    }

    public function testViewerGetsPickerWithCreateFalse(): void
    {
        $this->actAs('viewer');
        $response = $this->apiGet("tag-test/tag-posts/{$this->postID}/schema");
        $body = $this->decode($response);
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'Tags');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $fields);
        $this->assertSame('ApiMultiPicker', $fields[0]['component'] ?? null);
        $this->assertFalse($fields[0]['data']['picker']['create'] ?? null);
    }

    public function testPickerListAndContextReadTheCandidates(): void
    {
        $this->actAs('editor');
        $schemaBody = $this->decode($this->apiGet("tag-test/tag-posts/{$this->postID}/schema"));
        $fields = $this->findFields($schemaBody['schema']['fields'] ?? [], 'Tags');
        $picker = $fields[0]['data']['picker'] ?? [];
        $list = $picker['list'] ?? '';
        $path = substr($list, strpos($list, '/admin/api/') + strlen('/admin/api/'));
        $response = $this->apiGet($path, ['q' => 'Gr', 'context' => $picker['context'] ?? []]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([['ID' => $this->greenID, 'Title' => 'Green']], $body['items'] ?? null);
        $this->assertSame(1, $body['total'] ?? null);
    }

    public function testNewRecordSchemaMarksPickerWithNoSelection(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('tag-test/tag-posts/new/schema', ['context' => ['class' => TagPost::class]]);
        $body = $this->decode($response);
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'Tags');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $fields);
        $picker = $fields[0]['data']['picker'] ?? [];
        $this->assertSame('ApiMultiPicker', $fields[0]['component'] ?? null);
        $this->assertSame('list', $picker['kind'] ?? null);
        $this->assertSame([], $picker['selected'] ?? null);
        $this->assertSame('tag-test/tag-posts/new', $picker['context']['record'] ?? null);
    }

    public function testEditorCreatesTagWithTitleOnly(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('tag-test/tag-items', ['Title' => 'Yellow']);
        $body = $this->decode($response);
        $this->assertSame(201, $response->getStatusCode());
        $this->assertSame('Yellow', $body['Title'] ?? null);
        $this->assertIsInt($body['ID'] ?? null);
        $this->assertGreaterThan(0, $body['ID'] ?? 0);
        $this->assertSame(1, TagItem::get()->filter('Title', 'Yellow')->count());
    }

    public function testViewerMayNotCreateTag(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPost('tag-test/tag-items', ['Title' => 'Yellow']);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame(0, TagItem::get()->filter('Title', 'Yellow')->count());
    }

    public function testPatchOfTagIDsLinksExactlyThoseIDs(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("tag-test/tag-posts/{$this->postID}", ['Tags' => [$this->greenID, $this->blueID]]);
        $body = $this->decode($response);
        $expected = [$this->greenID, $this->blueID];
        sort($expected);
        $returned = $body['Tags'] ?? [];
        sort($returned);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($expected, $returned);
        $this->assertSame($expected, $this->linkedIDs());
        $this->assertSame(3, TagItem::get()->count());
        $this->assertSame(0, TagItem::get()->filter('Title', [(string) $this->greenID, (string) $this->blueID])->count());
    }

    public function testTitleInPlaceOfIDIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("tag-test/tag-posts/{$this->postID}", ['Tags' => ['Purple']]);
        $this->assertApiError($response, 422, 'value_not_allowed', 'Tags');
        $this->assertSame(0, TagItem::get()->filter('Title', 'Purple')->count());
        $this->assertSame([$this->redID], $this->linkedIDs());
    }

    public function testIDOutsideCandidatesIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("tag-test/tag-posts/{$this->postID}", ['Tags' => [99999]]);
        $this->assertApiError($response, 422, 'value_not_allowed', 'Tags');
        $this->assertSame([$this->redID], $this->linkedIDs());
        $this->assertSame(3, TagItem::get()->count());
    }

    public function testTagListSearchesByTitle(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('tag-test/tag-items', ['q' => 'Gr']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['Green'], array_column($body['items'] ?? [], 'Title'));
        $this->assertSame(1, $body['total'] ?? null);
    }

    public function testRefusedRecordWriteLeavesTagLinksAsTheyWere(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("tag-test/tag-posts/{$this->postID}", ['Tags' => [$this->greenID], 'Title' => '']);
        $this->assertApiError($response, 422, 'validation_failed');
        $this->assertSame([$this->redID], $this->linkedIDs());
        $this->assertSame('First post', TagPost::get()->byID($this->postID)->Title);
    }

    private function linkedIDs(): array
    {
        $ids = array_map('intval', TagPost::get()->byID($this->postID)->Tags()->column('ID'));
        sort($ids);
        return $ids;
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
