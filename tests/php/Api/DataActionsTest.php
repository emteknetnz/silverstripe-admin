<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\Admin\Api\ActionRegistry;
use SilverStripe\Admin\Tests\Api\DataActionsTest\CopyPageHandler;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ShareDraftContent\Models\ShareToken;
use SilverStripe\UserForms\Model\EditableFormField\EditableTextField;
use SilverStripe\UserForms\Model\UserDefinedForm;
use SilverStripe\Versioned\Versioned;

class DataActionsTest extends ApiTestCase
{
    private const SUGGEST_PATH = 'userforms/editable-form-fields:suggest-segment';

    private int $pageID = 0;

    private int $hiddenID = 0;

    private int $formID = 0;

    private int $fieldID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = Page::create(['Title' => 'Share me', 'URLSegment' => 'share-me']);
        $page->write();
        $this->pageID = $page->ID;
        $hidden = Page::create(['Title' => 'Hidden', 'URLSegment' => 'share-hidden', 'CanViewType' => 'OnlyTheseUsers']);
        $hidden->write();
        $this->hiddenID = $hidden->ID;
        $form = UserDefinedForm::create(['Title' => 'Contact', 'URLSegment' => 'data-contact']);
        $form->write();
        $form->createInitialFormStep(true);
        $this->formID = $form->ID;
        $field = EditableTextField::create(['Title' => 'Email', 'Name' => 'EmailField', 'Sort' => 2]);
        $form->Fields()->add($field);
        $this->fieldID = $field->ID;
    }

    public function testShareDraftLinkAnswersWithUrlAndExpires(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPost("cms/pages/{$this->pageID}:share-draft-link", new \stdClass());
        $body = $this->decode($response);
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['expires', 'url'], $keys);
        $this->assertMatchesRegularExpression('#/preview/[0-9a-f]+/[0-9a-f]{16}$#', $body['url']);
        $tokens = ShareToken::get()->filter('PageID', $this->pageID);
        $this->assertSame(1, $tokens->count());
        $token = $tokens->first();
        $this->assertSame(basename($body['url']), $token->Token);
        $this->assertMatchesRegularExpression('/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(Z|[+-]\d{2}:\d{2})$/', $body['expires']);
        $this->assertSame(strtotime($token->Created) + (int) $token->ValidForDays * 86400, strtotime($body['expires']));
    }

    public function testSecondShareDraftLinkMakesDifferentUrlAndSecondToken(): void
    {
        $this->actAs('viewer');
        $first = $this->apiPost("cms/pages/{$this->pageID}:share-draft-link", new \stdClass());
        $second = $this->apiPost("cms/pages/{$this->pageID}:share-draft-link", new \stdClass());
        $this->assertSame(200, $first->getStatusCode());
        $this->assertSame(200, $second->getStatusCode());
        $this->assertNotSame($this->decode($first)['url'] ?? null, $this->decode($second)['url'] ?? null);
        $this->assertSame(2, ShareToken::get()->filter('PageID', $this->pageID)->count());
    }

    public function testShareDraftLinkOnUnviewablePageIsNotFoundAndMakesNoToken(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPost("cms/pages/{$this->hiddenID}:share-draft-link", new \stdClass());
        $this->assertApiError($response, 404, 'not_found');
        $this->assertSame(0, ShareToken::get()->filter('PageID', $this->hiddenID)->count());
    }

    public function testAnonymousVisitorOpensReturnedLink(): void
    {
        $this->actAs('viewer');
        $url = $this->decode($this->apiPost("cms/pages/{$this->pageID}:share-draft-link", new \stdClass()))['url'] ?? '';
        $this->logOut();
        $response = $this->get(Director::makeRelative($url));
        $this->assertSame(200, $response->getStatusCode());
    }

    public function testPageMetaCanHasShareDraftLinkFlagAndNoSuggestSegmentFlag(): void
    {
        $this->actAs('viewer');
        $response = $this->apiGet("cms/pages/{$this->pageID}");
        $can = $this->decode($response)['meta']['can'] ?? [];
        $this->assertSame(200, $response->getStatusCode());
        $this->assertTrue($can['share-draft-link'] ?? null);
        $this->assertArrayNotHasKey('suggest-segment', $can);
    }

    public function testHandlerReturningNewRecordAnswers201WithLocation(): void
    {
        Config::modify()->merge(ActionRegistry::class, 'actions', [[
            'name' => 'test-copy',
            'classes' => [SiteTree::class],
            'can' => 'canEdit',
            'handler' => CopyPageHandler::class,
        ]]);
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->pageID}:test-copy", new \stdClass());
        $body = $this->decode($response);
        $copy = Versioned::get_by_stage(SiteTree::class, Versioned::DRAFT)->filter('URLSegment', 'share-me-copy')->first();
        $newID = $copy?->ID;
        $this->assertSame(201, $response->getStatusCode());
        $this->assertNotNull($newID);
        $this->assertNotSame($this->pageID, $newID);
        $this->assertStringEndsWith("/admin/api/cms/pages/{$newID}", (string) $response->getHeader('Location'));
        $this->assertSame($newID, $body['ID'] ?? null);
        $this->assertSame('Copy of Share me', $body['Title'] ?? null);
    }

    public function testSuggestSegmentTurnsValueIntoFieldName(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost(DataActionsTest::SUGGEST_PATH, $this->suggestBody());
        $this->assertSame(200, $response->getStatusCode());
        $this->assertEquals(['suggestion' => 'First_Name', 'preview' => 'First_Name'], $this->decode($response));
    }

    public function testSuggestSegmentMakesNameUniqueAmongSiblings(): void
    {
        $taken = EditableTextField::create(['Title' => 'Taken', 'Name' => 'First_Name', 'Sort' => 3]);
        UserDefinedForm::get()->byID($this->formID)->Fields()->add($taken);
        $this->actAs('admin');
        $response = $this->apiPost(DataActionsTest::SUGGEST_PATH, $this->suggestBody());
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('First_Name_1', $this->decode($response)['suggestion'] ?? null);
    }

    public function testSuggestSegmentOnNonSegmentFieldIsFieldNotWritable(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost(DataActionsTest::SUGGEST_PATH, ['field' => 'Title'] + $this->suggestBody());
        $this->assertApiError($response, 422, 'field_not_writable', 'Title');
    }

    public function testSuggestSegmentWithoutEditPermissionIsForbidden(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPost(DataActionsTest::SUGGEST_PATH, $this->suggestBody());
        $this->assertApiError($response, 403, 'forbidden');
    }

    public function testSuggestSegmentWithMissingIdIsNotFound(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost(DataActionsTest::SUGGEST_PATH, ['id' => $this->fieldID + 1000] + $this->suggestBody());
        $this->assertApiError($response, 404, 'not_found');
    }

    public function testSuggestSegmentWithNonPositiveIdIsValidationFailed(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost(DataActionsTest::SUGGEST_PATH, ['id' => 0] + $this->suggestBody());
        $this->assertApiError($response, 422, 'validation_failed', 'id');
    }

    public function testSuggestSegmentWithUnknownBodyKeyIsValidationFailed(): void
    {
        $this->actAs('admin');
        $body = $this->suggestBody() + ['resource' => 'userforms/editable-form-fields'];
        $response = $this->apiPost(DataActionsTest::SUGGEST_PATH, $body);
        $this->assertApiError($response, 422, 'validation_failed', 'resource');
    }

    public function testRowSchemaNamesSuggestActionAndHoldsNoUrl(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("userforms/editable-form-fields/{$this->fieldID}/schema");
        $entries = $this->findFields($this->decode($response)['schema']['fields'] ?? [], 'Name');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $entries);
        $this->assertSame('suggest-segment', $entries[0]['data']['suggestAction'] ?? null);
        $this->assertStringNotContainsString('/suggest', json_encode($entries[0], JSON_UNESCAPED_SLASHES));
    }

    public function testSuggestSegmentOnRecordAddressIsActionNotAvailable(): void
    {
        $this->actAs('admin');
        $body = ['field' => 'Name', 'value' => 'First Name'];
        $response = $this->apiPost("userforms/editable-form-fields/{$this->fieldID}:suggest-segment", $body);
        $this->assertApiError($response, 422, 'action_not_available');
    }

    public function testRootListsSuggestSegmentForEditableFormFieldsAndPages(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('');
        $modules = $this->decode($response)['modules'] ?? [];
        $this->assertSame(200, $response->getStatusCode());
        $this->assertContains('suggest-segment', $modules['userforms']['resources']['editable-form-fields']['collectionActions'] ?? []);
        $pageActions = $modules['cms']['resources']['pages']['collectionActions'] ?? [];
        $this->assertContains('export', $pageActions);
        $this->assertContains('suggest-segment', $pageActions);
    }

    private function suggestBody(): array
    {
        return ['id' => $this->fieldID, 'field' => 'Name', 'value' => 'First Name'];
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

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
