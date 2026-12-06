<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Versioned\Versioned;

class EditorApiTest extends ApiTestCase
{
    private const EXTERNAL_LINK = 'admin/forms/editor-external-link';

    public function testExternalLinkSchemaHasUrlField(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet(EditorApiTest::EXTERNAL_LINK . '/schema', [], ['X-Formschema-Request' => 'schema']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('ApiForm_forms_editor-external-link', $body['schema']['name']);
        $linkFields = $this->findFields($body['schema']['fields'], 'Link');
        $this->assertCount(1, $linkFields);
        $this->assertSame('URL', $linkFields[0]['title']);
        $this->assertStringEndsWith('/admin/api/admin/forms/editor-external-link:validate', $body['schema']['action']);
    }

    public static function provideValidateRefused(): array
    {
        return [
            'value is not a URL' => [
                'path' => 'admin/forms/editor-external-link:validate',
                'values' => ['Link' => 'not a url'],
                'status' => 422,
                'code' => 'validation_failed',
                'field' => 'Link',
            ],
            'link text required by context' => [
                'path' => 'admin/forms/editor-external-link:validate?' . http_build_query(['context' => ['requireLinkText' => 1]]),
                'values' => ['Link' => 'https://www.example.com'],
                'status' => 422,
                'code' => 'validation_failed',
                'field' => 'Text',
            ],
            'key is not a field of the form' => [
                'path' => 'admin/forms/editor-external-link:validate',
                'values' => ['Link' => 'https://www.example.com', 'Nope' => 'x'],
                'status' => 422,
                'code' => 'field_not_writable',
                'field' => 'Nope',
            ],
        ];
    }

    #[DataProvider('provideValidateRefused')]
    public function testValidateRefused(string $path, array $values, int $status, string $code, string $field): void
    {
        $this->actAs('editor');
        $this->assertApiError($this->apiPost($path, $values), $status, $code, $field);
    }

    public function testValidateGoodUrlReturnsCleanedValues(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost(EditorApiTest::EXTERNAL_LINK . ':validate', ['Link' => 'https://www.example.com']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('https://www.example.com', $body['values']['Link']);
        $this->assertArrayNotHasKey('status', $body);
    }

    public function testValidateWithoutCsrfTokenIsRefused(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost(EditorApiTest::EXTERNAL_LINK . ':validate', ['Link' => 'https://www.example.com'], false);
        $this->assertApiError($response, 403, 'invalid_csrf_token');
    }

    public function testInternalLinkPageFieldIsTreePicker(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('admin/forms/editor-internal-link/schema', [], ['X-Formschema-Request' => 'schema']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $pageFields = $this->findFields($body['schema']['fields'], 'PageID');
        $this->assertCount(1, $pageFields);
        $this->assertSame('ApiTreePicker', $pageFields[0]['component']);
        $this->assertSame('tree', $pageFields[0]['data']['picker']['kind']);
        $this->assertStringEndsWith('/admin/api/cms/pages', $pageFields[0]['data']['picker']['list']);
        $this->assertStringNotContainsString('/field/', $response->getBody());
    }

    public function testUnknownFormNameIsNotFound(): void
    {
        $this->actAs('editor');
        $this->assertApiError($this->apiGet('admin/forms/editor-nope-link/schema'), 404, 'not_found');
        $response = $this->apiPost('admin/forms/editor-nope-link:validate', ['Link' => 'https://www.example.com']);
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testAnonymousRequestIsUnauthenticated(): void
    {
        $this->loginAnonymously();
        $this->assertApiError($this->apiGet(EditorApiTest::EXTERNAL_LINK . '/schema'), 401, 'unauthenticated');
    }

    public function testUserWithoutCmsAccessIsForbidden(): void
    {
        $this->actAs('none');
        $this->assertApiError($this->apiGet(EditorApiTest::EXTERNAL_LINK . '/schema'), 403, 'forbidden');
    }

    public static function provideAnchorsComeFromPageContent(): array
    {
        return [
            'editor' => ['role' => 'editor'],
            'viewer who cannot edit' => ['role' => 'viewer'],
        ];
    }

    #[DataProvider('provideAnchorsComeFromPageContent')]
    public function testAnchorsComeFromPageContent(string $role): void
    {
        $id = $this->createPage('<p><a id="x">y</a></p>', 'Inherit');
        $this->actAs($role);
        $response = $this->apiGet("cms/pages/$id/anchors");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['x'], $this->decode($response)['items']);
    }

    public function testAnchorsOfPageUserCannotViewAreNotFound(): void
    {
        $id = $this->createPage('<p><a id="x">y</a></p>', 'OnlyTheseUsers');
        $this->actAs('viewer');
        $this->assertApiError($this->apiGet("cms/pages/$id/anchors"), 404, 'not_found');
    }

    public function testPatchOfContentRemovesScriptElement(): void
    {
        $id = $this->createPage('<p>old</p>', 'Inherit');
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/$id", ['Content' => '<p>a</p><script>b</script>']);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringNotContainsString('<script', $this->decode($response)['Content']);
        $draft = Versioned::get_by_stage(SiteTree::class, Versioned::DRAFT)->byID($id);
        $this->assertSame('<p>a</p>', $draft->Content);
    }

    private function createPage(string $content, string $canViewType): int
    {
        $page = Page::create([
            'Title' => 'Editor Test Page',
            'URLSegment' => 'editor-test-page',
            'Content' => $content,
            'CanViewType' => $canViewType,
        ]);
        $page->write();
        return $page->ID;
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
