<?php

namespace SilverStripe\Admin\Tests\Contract;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\CMS\Model\RedirectorPage;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\SecurityToken;

class PageScreenFixturesTest extends PageApiTestCase
{
    /**
     * @var array<string, int>
     */
    private array $pageIDs = [];

    protected function setUp(): void
    {
        parent::setUp();
        DBDatetime::set_mock_now('2000-01-01 00:00:00');
        $this->pageIDs['About us'] = (int) $this->createPublishedPage('About us')->ID;
        $contact = $this->createPublishedPage('Contact');
        $contact->Title = 'Contact us';
        $contact->write();
        $this->pageIDs['Contact'] = (int) $contact->ID;
        $this->createPublishedPage('Offices', (int) $contact->ID);
        $this->pageIDs['News'] = (int) $this->createPage('News')->ID;
        $redirector = $this->createPage('Old address', 0, RedirectorPage::class, [
            'RedirectionType' => 'External',
            'ExternalURL' => 'https://example.com/',
        ]);
        $redirector->publishRecursive();
        $this->pageIDs['Old address'] = (int) $redirector->ID;
        $this->actAs('administrator');
    }

    private function read(string $url, string $schema, string $fixture): array
    {
        $response = $this->apiRequest('GET', $url, $schema, fixture: $fixture);
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    /**
     * @return array<int, array>
     */
    private function walkFields(array $fields): array
    {
        $all = [];
        foreach ($fields as $field) {
            $all[] = $field;
            $all = array_merge($all, $this->walkFields($field['children'] ?? []));
        }
        return $all;
    }

    public static function provideRecordPage(): array
    {
        return [
            'published' => [
                'title' => 'About us',
                'fixture' => 'page-published',
                'status' => 'published',
                'hasChildren' => false,
                'isPublished' => true,
            ],
            'modified' => [
                'title' => 'Contact',
                'fixture' => 'page-modified',
                'status' => 'modified',
                'hasChildren' => true,
                'isPublished' => true,
            ],
            'draft' => [
                'title' => 'News',
                'fixture' => 'page-draft',
                'status' => 'draft',
                'hasChildren' => false,
                'isPublished' => false,
            ],
        ];
    }

    #[DataProvider('provideRecordPage')]
    public function testRecordPage(
        string $title,
        string $fixture,
        string $status,
        bool $hasChildren,
        bool $isPublished
    ): void {
        $meta = $this->read($this->pageUrl($this->pageIDs[$title]), 'record', $fixture)['meta'];
        $this->assertSame($status, $meta['status']);
        $this->assertSame($hasChildren, $meta['hasChildren']);
        $this->assertArrayHasKey('page', $meta);
        if (!$isPublished) {
            $this->assertNull($meta['versioned']['liveVersion']);
            return;
        }
        $this->assertIsInt($meta['versioned']['liveVersion']);
        $this->assertArrayHasKey('unpublish', $meta['confirm'] ?? []);
        $this->assertArrayHasKey('archive', $meta['confirm'] ?? []);
        if ($hasChildren) {
            $this->assertStringContainsString('all of its child pages', $meta['confirm']['archive']);
        } else {
            $this->assertStringNotContainsString('all of its child pages', $meta['confirm']['archive']);
        }
    }

    public static function provideFormSchemaPage(): array
    {
        return [
            'content' => [
                'query' => '',
                'fixture' => 'page-content',
                'present' => 'Title',
                'absent' => 'CanViewType',
            ],
            'settings' => [
                'query' => '?variant=settings',
                'fixture' => 'page-settings',
                'present' => 'CanViewType',
                'absent' => 'Title',
            ],
        ];
    }

    #[DataProvider('provideFormSchemaPage')]
    public function testFormSchemaPage(string $query, string $fixture, string $present, string $absent): void
    {
        $answer = $this->read($this->pageUrl($this->pageIDs['Contact'], '/schema' . $query), 'form-schema', $fixture);
        $fieldNames = array_column($this->walkFields($answer['schema']['fields']), 'name');
        $names = array_map(fn (string $name) => rtrim($name, '[]'), $fieldNames);
        $this->assertContains($present, $names);
        $this->assertNotContains($absent, $names);
    }

    public function testRecordPageSettings(): void
    {
        $url = $this->pageUrl($this->pageIDs['Contact'], '?variant=settings');
        $answer = $this->read($url, 'record', 'page-settings');
        $this->assertArrayHasKey('CanViewType', $answer);
        $this->assertArrayNotHasKey('Title', $answer);
        $this->assertStringEndsWith('?variant=settings', $answer['links']['self']);
    }

    public function testTypeListPagesRoot(): void
    {
        $answer = $this->read(PageApiTestCase::ROOT . '/types', 'type-list', 'pages-root');
        $titles = array_column($answer['items'], 'title');
        sort($titles);
        $this->assertSame(['Error Page', 'Page', 'Redirector Page', 'Virtual Page'], $titles);
    }

    public function testPagedListPagesList(): void
    {
        $answer = $this->read(PageApiTestCase::ROOT . '?filter[ParentID]=0', 'paged-list', 'pages-list');
        $items = $answer['items'];
        $meta = array_column($items, 'meta');
        $this->assertSame(['About us', 'Contact us', 'News', 'Old address'], array_column($items, 'Title'));
        $this->assertSame(['published', 'modified', 'draft', 'published'], array_column($meta, 'status'));
        $this->assertSame(['Page', 'Page', 'Page', 'Redirector Page'], array_column($meta, 'typeTitle'));
        foreach ($items as $item) {
            $this->assertArrayHasKey('LastEdited', $item);
            $this->assertArrayNotHasKey('page', $item['meta']);
        }
    }

    public function testBatchOperationResultPages(): void
    {
        $locked = $this->createPage('Locked', 0, \Page::class, ['CanEditType' => 'OnlyTheseUsers']);
        $this->actAs('editor');
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $body = ['ids' => [$this->pageIDs['News'], (int) $locked->ID]];
        $response = $this->apiRequest(
            'POST',
            PageApiTestCase::ROOT . ':publish',
            'batch-operation-result',
            $body,
            ['X-SecurityID' => 'jig-token'],
            'pages',
            true
        );
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $this->assertSame([$this->pageIDs['News']], array_column($answer['items'], 'ID'));
        $this->assertSame('published', $answer['items'][0]['meta']['status']);
        $this->assertSame('Page', $answer['items'][0]['meta']['typeTitle'] ?? null);
        $this->assertSame([], $answer['removed']);
        $this->assertSame([(int) $locked->ID], array_column($answer['errors'], 'id'));
        $this->assertSame(['forbidden'], array_column($answer['errors'], 'code'));
    }

    public function testFormSchemaPageRedirector(): void
    {
        $url = $this->pageUrl($this->pageIDs['Old address'], '/schema');
        $answer = $this->read($url, 'form-schema', 'page-redirector');
        $names = [];
        foreach ($this->walkFields($answer['schema']['fields']) as $field) {
            if (array_key_exists('showWhen', $field['data'] ?? [])) {
                $names[] = $field['name'];
            }
        }
        sort($names);
        $this->assertSame(['ExternalURL', 'LinkToFileID', 'LinkToID'], $names);
        $values = array_column($answer['state']['fields'], 'value', 'name');
        $this->assertSame('External', $values['RedirectionType']);
        $this->assertSame('https://example.com/', $values['ExternalURL']);
    }
}
