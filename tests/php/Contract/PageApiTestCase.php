<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\DataList;
use SilverStripe\Security\SecurityToken;
use SilverStripe\SiteConfig\SiteConfig;
use SilverStripe\Versioned\Versioned;
use stdClass;

abstract class PageApiTestCase extends ApiTestCase
{
    protected $usesDatabase = true;

    protected const ROOT = 'admin/api/cms/pages';

    protected function setUp(): void
    {
        parent::setUp();
        $this->excludeTestOnlySubclasses(SiteTree::class);
        $this->setSiteConfig('Anyone', 'LoggedInUsers');
    }

    protected function setSiteConfig(string $viewType, string $editType, array $extra = []): void
    {
        $config = SiteConfig::current_site_config();
        $config->CanViewType = $viewType;
        $config->CanEditType = $editType;
        foreach ($extra as $name => $value) {
            $config->$name = $value;
        }
        $config->write();
        SiteTree::reset();
    }

    protected function createPage(string $title, int $parentID = 0, string $class = \Page::class, array $extra = []): SiteTree
    {
        $page = $class::create(['Title' => $title, 'ParentID' => $parentID] + $extra);
        $page->write();
        return $page;
    }

    protected function createPublishedPage(string $title, int $parentID = 0, array $extra = []): SiteTree
    {
        $page = $this->createPage($title, $parentID, \Page::class, $extra);
        $page->publishRecursive();
        return $page;
    }

    protected function createHiddenPage(string $title, int $parentID = 0): SiteTree
    {
        return $this->createPage($title, $parentID, \Page::class, ['CanViewType' => 'OnlyTheseUsers']);
    }

    protected function storedDraft(int|string $id): ?SiteTree
    {
        return Versioned::get_by_stage(SiteTree::class, Versioned::DRAFT)->byID($id);
    }

    protected function storedLive(int|string $id): ?SiteTree
    {
        return Versioned::get_by_stage(SiteTree::class, Versioned::LIVE)->byID($id);
    }

    protected function draftPages(): DataList
    {
        return Versioned::get_by_stage(SiteTree::class, Versioned::DRAFT);
    }

    protected function draftCount(): int
    {
        return $this->draftPages()->count();
    }

    /**
     * @return string[]
     */
    protected function childTitles(int|string $parentID): array
    {
        return Versioned::get_by_stage(SiteTree::class, Versioned::DRAFT)
            ->filter('ParentID', $parentID)
            ->sort(['Sort' => 'ASC', 'ID' => 'ASC'])
            ->column('Title');
    }

    protected function draftSort(SiteTree $page): int
    {
        return (int) $this->storedDraft($page->ID)->Sort;
    }

    protected function pageUrl(SiteTree|int|string $page, string $suffix = ''): string
    {
        return PageApiTestCase::ROOT . '/' . ($page instanceof SiteTree ? $page->ID : $page) . $suffix;
    }

    protected function send(
        string $method,
        string $url,
        array|object|null $body = null,
        string $schema = 'record',
        bool $writesLive = false
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, $url, $schema, $body, ['X-SecurityID' => 'jig-token'], null, $writesLive);
    }

    protected function sendOperation(
        SiteTree|int|string $page,
        string $operation,
        array|object|null $body = null,
        string $schema = 'record',
        bool $writesLive = false,
        string $query = ''
    ): HTTPResponse {
        return $this->send('POST', $this->pageUrl($page, ":$operation") . $query, $body ?? new stdClass(), $schema, $writesLive);
    }

    protected function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    protected function assertSingleError(int $status, string $code, HTTPResponse $response, ?string $field = null): array
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        if ($field === null) {
            $this->assertArrayNotHasKey('field', $errors[0]);
        } else {
            $this->assertSame($field, $errors[0]['field']);
        }
        return $errors[0];
    }

    /**
     * @param SiteTree[] $pages
     * @return array<int, array{ParentID: string, Sort: string, Title: string}>
     */
    protected function snapshotOf(array $pages): array
    {
        $snapshot = ['count' => $this->draftCount()];
        foreach ($pages as $page) {
            $draft = $this->storedDraft($page->ID);
            $snapshot[$page->ID] = $draft ? [(string) $draft->ParentID, (string) $draft->Sort, $draft->Title] : null;
        }
        return $snapshot;
    }

    protected function queryCountOf(HTTPResponse $response): int
    {
        $id = $response->getHeader('X-Request-Id');
        foreach (Probe::collected() as $line) {
            if ($line['type'] === 'request' && ($line['rid'] ?? null) === $id) {
                return $line['queryCount'];
            }
        }
        $this->fail("No request line in the probe for request $id");
    }
}
