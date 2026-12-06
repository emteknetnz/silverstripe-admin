<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Control\HTTPResponse;
use stdClass;

class ReportsApiTest extends ApiTestCase
{
    private const BROKEN = 'SilverStripe-CMS-Reports-BrokenLinksReport';

    private const RECENT = 'SilverStripe-CMS-Reports-RecentlyEditedReport';

    public function testEditorListsBothReports(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('reports/reports');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertTrue(array_is_list($body['items'] ?? null));
        $items = array_column($body['items'], null, 'name');
        $this->assertArrayHasKey(self::BROKEN, $items);
        $this->assertArrayHasKey(self::RECENT, $items);
        $this->assertSame('Broken links report', $items[self::BROKEN]['title']);
        $this->assertArrayHasKey('description', $items[self::BROKEN]);
        $this->assertSame('Pages edited in the last 2 weeks', $items[self::RECENT]['title']);
    }

    public static function provideNoPermissionsIsForbidden(): array
    {
        return [
            'list' => ['path' => 'reports/reports'],
            'report' => ['path' => 'reports/reports/' . ReportsApiTest::BROKEN],
            'rows' => ['path' => 'reports/reports/' . ReportsApiTest::BROKEN . '/rows'],
        ];
    }

    #[DataProvider('provideNoPermissionsIsForbidden')]
    public function testNoPermissionsIsForbidden(string $path): void
    {
        $this->actAs('none');
        $this->assertApiError($this->apiGet($path), 403, 'forbidden');
    }

    public static function provideNotAReportIsNotFound(): array
    {
        return [
            'unknown name' => ['path' => 'reports/reports/Nope-Report'],
            'record class' => ['path' => 'reports/reports/SilverStripe-Security-Member'],
            'record class rows' => ['path' => 'reports/reports/SilverStripe-Security-Member/rows'],
            'abstract base class' => ['path' => 'reports/reports/SilverStripe-Reports-Report'],
        ];
    }

    #[DataProvider('provideNotAReportIsNotFound')]
    public function testNotAReportIsNotFound(string $path): void
    {
        $this->actAs('editor');
        $this->assertApiError($this->apiGet($path), 404, 'not_found');
    }

    public function testBrokenLinksReportGivesColumnsAndFilterSchema(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('reports/reports/' . self::BROKEN);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Broken links report', $body['title'] ?? null);
        $this->assertSame(['Title', 'LastEdited', 'BrokenReason', 'AbsoluteLink'], array_column($body['columns'] ?? [], 'name'));
        $this->assertSame(['Page name', 'Date last published', 'Problem type', 'URL'], array_column($body['columns'] ?? [], 'title'));
        $this->assertCount(1, $this->findFields($body['filterSchema']['schema']['fields'] ?? [], 'CheckSite'));
    }

    public function testRecentlyEditedRowsIncludeDraftPage(): void
    {
        Page::create(['Title' => 'Reports Recent Page'])->write();
        $this->actAs('editor');
        $response = $this->apiGet('reports/reports/' . self::RECENT . '/rows', ['limit' => 100]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertContains('Reports Recent Page', array_column($body['items'] ?? [], 'Title'));
        $this->assertIsInt($body['total'] ?? null);
        $this->assertSame(100, $body['limit'] ?? null);
        $this->assertSame(0, $body['offset'] ?? null);
        $this->assertStringContainsString('private', $response->getHeader('Cache-Control'));
    }

    public function testBrokenLinksRowsFollowTheCheckSiteFilter(): void
    {
        $this->writeBrokenPage();
        $this->actAs('editor');
        $path = 'reports/reports/' . self::BROKEN . '/rows';
        $draft = $this->apiGet($path, ['filters' => ['CheckSite' => 'Draft'], 'limit' => 100]);
        $draftBody = $this->decode($draft);
        $this->assertSame(200, $draft->getStatusCode());
        $this->assertContains('Reports Broken Page', array_column($draftBody['items'] ?? [], 'Title'));
        $row = array_column($draftBody['items'] ?? [], null, 'Title')['Reports Broken Page'] ?? [];
        $this->assertSame('has broken link', $row['BrokenReason'] ?? null);
        $this->assertStringNotContainsString('<', $row['Title'] ?? '<');
        $this->assertStringEndsWith('/reports-broken-page', rtrim((string) ($row['AbsoluteLink'] ?? ''), '/'));
        $default = $this->apiGet($path, ['limit' => 100]);
        $this->assertSame(200, $default->getStatusCode());
        $this->assertNotContains('Reports Broken Page', array_column($this->decode($default)['items'] ?? [], 'Title'));
        $published = $this->apiGet($path, ['filters' => ['CheckSite' => 'Published'], 'limit' => 100]);
        $this->assertSame(200, $published->getStatusCode());
        $this->assertNotContains('Reports Broken Page', array_column($this->decode($published)['items'] ?? [], 'Title'));
    }

    public function testRowsArePaged(): void
    {
        Page::create(['Title' => 'Reports Paged One'])->write();
        Page::create(['Title' => 'Reports Paged Two'])->write();
        $this->actAs('editor');
        $path = 'reports/reports/' . self::RECENT . '/rows';
        $response = $this->apiGet($path, ['limit' => 1]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $body['items'] ?? []);
        $this->assertSame(1, $body['limit'] ?? null);
        $this->assertSame(0, $body['offset'] ?? null);
        $this->assertGreaterThanOrEqual(2, $body['total'] ?? 0);
        $this->assertApiError($this->apiGet($path, ['limit' => 101]), 400, 'invalid_paging');
    }

    public function testExportAnswersCsvWithColumnTitlesFirst(): void
    {
        $this->writeBrokenPage();
        $this->actAs('editor');
        $response = $this->apiPost('reports/reports/' . self::BROKEN . ':export', ['filters' => new stdClass()]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringStartsWith('text/csv', $response->getHeader('Content-Type'));
        $this->assertStringStartsWith('attachment', $response->getHeader('Content-Disposition'));
        $firstLine = rtrim(explode("\n", $response->getBody())[0], "\r");
        $this->assertSame(['Page name', 'Date last published', 'Problem type', 'URL'], str_getcsv($firstLine));
        $draft = $this->apiPost('reports/reports/' . self::BROKEN . ':export', ['filters' => ['CheckSite' => 'Draft']]);
        $this->assertSame(200, $draft->getStatusCode());
        $this->assertStringContainsString('Reports Broken Page', $draft->getBody());
    }

    public function testExportByNoPermissionsIsJsonForbidden(): void
    {
        $this->actAs('none');
        $response = $this->apiPost('reports/reports/' . self::BROKEN . ':export', ['filters' => new stdClass()]);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertStringStartsNotWith('text/csv', $response->getHeader('Content-Type'));
    }

    public function testExportWithoutCsrfTokenIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost('reports/reports/' . self::BROKEN . ':export', ['filters' => new stdClass()], false);
        $this->assertApiError($response, 403, 'invalid_csrf_token');
    }

    public function testAnonymousReportListIsUnauthenticated(): void
    {
        $this->loginAnonymously();
        $this->assertApiError($this->apiGet('reports/reports'), 401, 'unauthenticated');
    }

    private function writeBrokenPage(): void
    {
        Page::create([
            'Title' => 'Reports Broken Page',
            'Content' => '<p><a href="[sitetree_link,id=99999]">broken</a></p>',
        ])->write();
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
