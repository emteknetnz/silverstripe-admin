<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\File;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;

class HistoryApiTest extends ApiTestCase
{
    private int $pageID = 0;

    private int $fileID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate('HistoryApiTest');
        $page = Page::create(['Title' => 'Original Title', 'URLSegment' => 'history-test-page']);
        $page->write();
        $page->Title = 'Changed Title';
        $page->write();
        $this->pageID = $page->ID;
        $file = File::create();
        $file->Title = 'File Version One';
        $file->setFromString('history text', 'history-file.txt');
        $file->write();
        $file->Title = 'File Version Two';
        $file->write();
        $this->fileID = $file->ID;
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    public function testPageVersionReadShowsOldTitle(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/versions/1");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayHasKey('schema', $body);
        $this->assertArrayHasKey('state', $body);
        $titles = $this->findFields($body['state']['fields'] ?? [], 'Title');
        $this->assertCount(1, $titles);
        $this->assertSame('Original Title', $titles[0]['value'] ?? null);
        $this->assertStringNotContainsString('Changed Title', $response->getBody());
        $draftTitle = DB::prepared_query('SELECT "Title" FROM "SiteTree" WHERE "ID" = ?', [$this->pageID])->value();
        $this->assertSame('Changed Title', $draftTitle);
    }

    public function testVersionSchemaIsReadOnly(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/versions/1");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $fields = $body['schema']['fields'] ?? [];
        $this->assertCount(1, $this->findFields($fields, 'Title'));
        $visited = [];
        $notReadOnly = [];
        $this->walkNodes($fields, $visited, $notReadOnly);
        $this->assertNotEmpty($visited);
        $this->assertSame([], $notReadOnly);
    }

    public function testCompareMarksChangedTitleWords(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/versions/2", ['compareTo' => 1]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $titles = $this->findFields($body['state']['fields'] ?? [], 'Title');
        $this->assertCount(1, $titles);
        $this->assertIsString($titles[0]['value'] ?? null);
        $this->assertStringContainsString('<del>Original</del>', $titles[0]['value']);
        $this->assertStringContainsString('<ins>Changed</ins>', $titles[0]['value']);
    }

    public function testViewerCannotReadVersion(): void
    {
        $this->actAs('viewer');
        $response = $this->apiGet("cms/pages/{$this->pageID}/versions/1");
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertStringNotContainsString('Original Title', $response->getBody());
    }

    public static function provideUnknownVersionIsNotFound(): array
    {
        return [
            'unknown' => [
                'version' => '999',
            ],
            'zero' => [
                'version' => '0',
            ],
            'not a number' => [
                'version' => 'abc',
            ],
        ];
    }

    #[DataProvider('provideUnknownVersionIsNotFound')]
    public function testUnknownVersionIsNotFound(string $version): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/versions/{$version}");
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testFileVersionReadAsAdmin(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("assets/files/{$this->fileID}/versions/1");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayHasKey('schema', $body);
        $this->assertArrayHasKey('state', $body);
        $titles = $this->findFields($body['state']['fields'] ?? [], 'Title');
        $this->assertCount(1, $titles);
        $this->assertSame('File Version One', $titles[0]['value'] ?? null);
    }

    public function testNonVersionedResourceHasNoVersionRoute(): void
    {
        $group = Group::create(['Title' => 'History Group']);
        $group->write();
        $this->actAs('admin');
        $response = $this->apiGet("framework/groups/{$group->ID}/versions/1");
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testUnknownCompareToIsNotFound(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/versions/2", ['compareTo' => 999]);
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testVersionListStillAnswers(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/versions");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(2, $body['total'] ?? null);
        $this->assertSame(2, $body['items'][0]['version'] ?? null);
        $this->assertSame('Changed Title', $body['items'][0]['title'] ?? null);
    }

    private function walkNodes(array $nodes, array &$visited, array &$notReadOnly): void
    {
        foreach ($nodes as $node) {
            $visited[] = $node['name'] ?? '?';
            if (($node['readOnly'] ?? null) !== true) {
                $notReadOnly[] = $node['name'] ?? '?';
            }
            $this->walkNodes($node['children'] ?? [], $visited, $notReadOnly);
        }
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
