<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Versioned\Versioned;

class PagesReadTest extends ApiTestCase
{
    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = Page::create([
            'Title' => 'Read Test Page',
            'URLSegment' => 'read-test-page',
            'Content' => '<p>Hello</p>',
            'CanViewType' => 'Inherit',
        ]);
        $page->write();
        $page->publishRecursive();
        $this->pageID = $page->ID;
    }

    public function testEditorReadsPageAsOneRecord(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
        $this->assertSame($this->pageID, $body['ID']);
        $this->assertSame('Read Test Page', $body['Title']);
        $this->assertStringContainsString('Hello', $body['Content']);
        $this->assertSame('Page', $body['meta']['className']);
        $this->assertTrue($body['meta']['can']['edit']);
        $this->assertStringEndsWith("/admin/api/cms/pages/{$this->pageID}", $body['links']['self']);
        $this->assertStringEndsWith("/admin/api/cms/pages/{$this->pageID}/schema", $body['links']['schema']);
        $this->assertArrayNotHasKey('SecurityID', $body);
        $this->assertArrayNotHasKey('CanViewType', $body);
    }

    public function testViewerReadsPageButCannotEditIt(): void
    {
        $this->actAs('viewer');
        $response = $this->apiGet("cms/pages/{$this->pageID}");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->pageID, $body['ID']);
        $this->assertFalse($body['meta']['can']['edit']);
    }

    public function testAnonymousRequestIsJsonUnauthenticated(): void
    {
        $this->loginAnonymously();
        $response = $this->apiGet("cms/pages/{$this->pageID}");
        $this->assertApiError($response, 401, 'unauthenticated');
        $this->assertStringStartsWith('application/json', $response->getHeader('Content-Type'));
        $this->assertSame('error', $this->decode($response)['status']);
        $this->assertStringNotContainsString('<html', $response->getBody());
    }

    public function testUserWithoutSectionCodeGetsNotFound(): void
    {
        $this->actAs('none');
        $response = $this->apiGet("cms/pages/{$this->pageID}");
        $this->assertApiError($response, 404, 'not_found');
        $this->assertArrayNotHasKey('Title', $this->decode($response));
        $this->assertStringNotContainsString('Read Test Page', $response->getBody());
    }

    public function testUnknownPageIDIsNotFound(): void
    {
        $this->actAs('editor');
        $missing = $this->pageID + 1000;
        $this->assertApiError($this->apiGet("cms/pages/$missing"), 404, 'not_found');
    }

    public static function provideInvalidIDIsNotFound(): array
    {
        return [
            'letters' => ['id' => 'abc'],
            'zero' => ['id' => '0'],
            'digits then letters' => ['id' => '1abc'],
        ];
    }

    #[DataProvider('provideInvalidIDIsNotFound')]
    public function testInvalidIDIsNotFound(string $id): void
    {
        $this->actAs('editor');
        $this->assertApiError($this->apiGet("cms/pages/$id"), 404, 'not_found');
    }

    public static function provideUnknownRouteIsNotFound(): array
    {
        return [
            'unknown resource' => ['path' => 'cms/nopes/{id}'],
            'unknown module' => ['path' => 'nope/pages/{id}'],
            'segment left after a matched route' => ['path' => 'cms/pages/{id}/schema/extra'],
            'handler method name as a segment' => ['path' => 'cms/pages/{id}/getRecord'],
            'handler method name at the root' => ['path' => 'getRecord'],
            'index at the root' => ['path' => 'index'],
            'unknown one segment' => ['path' => 'nope'],
        ];
    }

    #[DataProvider('provideUnknownRouteIsNotFound')]
    public function testUnknownRouteIsNotFound(string $path): void
    {
        $this->actAs('editor');
        $this->assertApiError($this->apiGet(str_replace('{id}', (string) $this->pageID, $path)), 404, 'not_found');
    }

    public function testContentSchemaNamesTinyMceHtmlEditorField(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema", [], ['X-Formschema-Request' => 'schema,state']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayHasKey('schema', $body);
        $this->assertArrayHasKey('state', $body);
        $this->assertSame("ApiForm_pages_{$this->pageID}", $body['schema']['name']);
        $fields = $this->findFields($body['schema']['fields'], 'Content');
        $this->assertCount(1, $fields);
        $this->assertSame('TinyMceHtmlEditorField', $fields[0]['component']);
        $this->assertMatchesRegularExpression(
            '#/_resources/vendor/silverstripe/htmleditor-tinymce/client/dist/esm/HtmlEditorField\.js\?h=[0-9a-f]{12}$#',
            $fields[0]['componentFile'] ?? ''
        );
        $stateFields = $this->findFields($body['state']['fields'], 'Content');
        $this->assertCount(1, $stateFields);
        $this->assertStringContainsString('Hello', $stateFields[0]['value']);
    }

    public function testSchemaWithoutHeaderReturnsSchemaAndState(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayHasKey('schema', $body);
        $this->assertArrayHasKey('state', $body);
    }

    public function testSettingsSchemaHasParentIDAndNoFieldUrls(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema", ['variant' => 'settings'], ['X-Formschema-Request' => 'schema,state']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame("ApiForm_pages_{$this->pageID}", $body['schema']['name']);
        $parentFields = $this->findFields($body['schema']['fields'], 'ParentID');
        $this->assertCount(1, $parentFields);
        $this->assertSame([], $this->findFields($body['schema']['fields'], 'Content'));
        $this->assertArrayNotHasKey('urlTree', $parentFields[0]);
        $this->assertArrayNotHasKey('urlTree', $parentFields[0]['data'] ?? []);
        $this->assertStringNotContainsString('/field/', $response->getBody());
    }

    public function testSettingsVariantOfRecordHoldsSettingsFieldsOnly(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}", ['variant' => 'settings']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->pageID, $body['ID']);
        $this->assertSame('Inherit', $body['CanViewType']);
        $this->assertArrayNotHasKey('Title', $body);
        $this->assertArrayNotHasKey('Content', $body);
        $this->assertArrayHasKey('meta', $body);
        $this->assertArrayHasKey('links', $body);
    }

    public static function provideUnknownVariantIsBadRequest(): array
    {
        return [
            'record' => ['path' => 'cms/pages/{id}'],
            'schema' => ['path' => 'cms/pages/{id}/schema'],
        ];
    }

    #[DataProvider('provideUnknownVariantIsBadRequest')]
    public function testUnknownVariantIsBadRequest(string $path): void
    {
        $this->actAs('editor');
        $response = $this->apiGet(str_replace('{id}', (string) $this->pageID, $path), ['variant' => 'nope']);
        $this->assertApiError($response, 400, 'invalid_variant');
    }

    public function testReadUsesDraftStage(): void
    {
        Versioned::withVersionedMode(function (): void {
            Versioned::set_stage(Versioned::DRAFT);
            $page = Page::get()->byID($this->pageID);
            $page->Title = 'Draft Title';
            $page->write();
        });
        $this->actAs('editor');
        Versioned::set_stage(Versioned::LIVE);
        $response = $this->apiGet("cms/pages/{$this->pageID}");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Draft Title', $this->decode($response)['Title']);
    }

    public function testRootListsPagesResourceForEditor(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertNotEmpty($body['securityID']);
        $this->assertIsString($body['securityID']);
        $this->assertIsString($body['version']);
        $this->assertIsArray($body['modules']['cms']['resources']['pages']);
    }

    public function testRootLeavesPagesOutForUserWithoutSectionCode(): void
    {
        $this->actAs('none');
        $response = $this->apiGet('');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertNotEmpty($body['securityID']);
        $this->assertIsString($body['securityID']);
        $this->assertArrayHasKey('modules', $body);
        $this->assertNull($body['modules']['cms']['resources']['pages'] ?? null);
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
