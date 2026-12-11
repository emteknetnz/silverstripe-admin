<?php

namespace SilverStripe\Admin\Tests\Api;

use BlocksPage;
use DNADesign\Elemental\Forms\ElementalAreaField;
use DNADesign\Elemental\Models\BaseElement;
use DNADesign\Elemental\Models\ElementalArea;
use DNADesign\Elemental\Models\ElementContent;
use MyBlock;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Forms\CompositeField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\ORM\DB;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Versioned\Versioned;
use stdClass;

class ElementalApiTest extends ApiTestCase
{
    private const COMPONENT_PATTERN = '#/_resources/vendor/dnadesign/silverstripe-elemental/client/dist/esm/ElementEditor\.js\?h=[0-9a-f]{12}$#';

    private const HTML = '<p>Hello <strong>world</strong></p>';

    private int $pageID = 0;

    private int $areaID = 0;

    private int $aID = 0;

    private int $bID = 0;

    private int $cID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Versioned::set_stage(Versioned::DRAFT);
        $this->logInWithPermission('ADMIN');
        $page = BlocksPage::create(['Title' => 'Elemental API page', 'URLSegment' => 'elemental-api-page']);
        $page->write();
        $this->assertGreaterThan(0, $page->ElementalAreaID);
        $this->pageID = $page->ID;
        $this->areaID = (int) $page->ElementalAreaID;
        $this->aID = $this->makeBlock(MyBlock::class, ['Title' => 'Block one', 'Sort' => 1]);
        $this->bID = $this->makeBlock(ElementContent::class, ['Title' => 'Content block', 'HTML' => ElementalApiTest::HTML, 'Sort' => 2]);
        $this->cID = $this->makeBlock(MyBlock::class, ['Title' => 'Block two', 'Sort' => 3]);
        $this->logOut();
    }

    public function testPageSchemaNamesTheBlockEditorAsALayoutEntry(): void
    {
        $this->actAs('editor');
        $body = $this->decode($this->apiGet("cms/pages/{$this->pageID}/schema"));
        $layout = $this->findLayoutFields($body['schema']['fields'] ?? []);
        $this->assertCount(1, $layout);
        $this->assertSame(['area' => $this->areaID], $layout[0]['data']['layout']);
        $this->assertSame('Structural', $layout[0]['schemaType'] ?? null);
        $this->assertIsString($layout[0]['componentFile'] ?? null);
        $this->assertMatchesRegularExpression(ElementalApiTest::COMPONENT_PATTERN, $layout[0]['componentFile']);
    }

    public function testViewerReadOnlyPageSchemaKeepsTheLayoutEntry(): void
    {
        $this->actAs('viewer');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $layout = $this->findLayoutFields($body['schema']['fields'] ?? []);
        $this->assertCount(1, $layout);
        $this->assertSame(['area' => $this->areaID], $layout[0]['data']['layout']);
        $this->assertMatchesRegularExpression(ElementalApiTest::COMPONENT_PATTERN, $layout[0]['componentFile'] ?? '');
        $this->assertEmpty($layout[0]['children'] ?? []);
    }

    public static function provideBlockKeyInPagePatchIsNotWritable(): array
    {
        return [
            'area field' => [
                'key' => 'ElementalArea',
                'value' => 1,
            ],
            'area has_one key' => [
                'key' => 'ElementalAreaID',
                'value' => 999999,
            ],
            'blocks relation' => [
                'key' => 'Elements',
                'value' => [],
            ],
        ];
    }

    #[DataProvider('provideBlockKeyInPagePatchIsNotWritable')]
    public function testBlockKeyInPagePatchIsNotWritable(string $key, mixed $value): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("cms/pages/{$this->pageID}", [$key => $value]);
        $this->assertApiError($response, 422, 'field_not_writable', $key);
        $this->assertSame($this->areaID, (int) BlocksPage::get()->byID($this->pageID)->ElementalAreaID);
        $this->assertCount(3, $this->areaSorts());
    }

    public function testAreaBlockListIsInSortOrderWithTitleTypeTitleAndSummary(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("elemental/elemental-areas/{$this->areaID}/elements");
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $items = $body['items'] ?? [];
        $this->assertSame(3, $body['total'] ?? null);
        $this->assertSame([$this->aID, $this->bID, $this->cID], array_column($items, 'ID'));
        $this->assertSame(['Block one', 'Content block', 'Block two'], array_column($items, 'Title'));
        $metas = array_column($items, 'meta');
        $this->assertSame(['My Block', 'Content', 'My Block'], array_column($metas, 'typeTitle'));
        $this->assertSame(['', 'Hello world', ''], array_column($metas, 'summary'));
        $this->assertSame(MyBlock::class, $metas[0]['className'] ?? null);
        foreach (['publish', 'unpublish', 'duplicate', 'archive'] as $key) {
            $this->assertArrayHasKey($key, $metas[0]['can'] ?? []);
        }
        $this->assertTrue($metas[0]['can']['publish'] ?? null);
    }

    public function testAreaChildTypesListThePageBlockTypesAndNeverBaseElement(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("elemental/elemental-areas/{$this->areaID}/elements/types");
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $classNames = array_column($body['items'] ?? [], 'className');
        $this->assertContains(MyBlock::class, $classNames);
        $this->assertContains(ElementContent::class, $classNames);
        $this->assertNotContains(BaseElement::class, $classNames);
        $this->assertSame(count($body['items']), $body['total'] ?? null);
    }

    public function testPostToAreaElementsCreatesABlockInThatArea(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("elemental/elemental-areas/{$this->areaID}/elements", ['ClassName' => MyBlock::class, 'MyField' => 'Made by API']);
        $this->assertSame(201, $response->getStatusCode());
        $body = $this->decode($response);
        $newID = $body['ID'] ?? 0;
        $this->assertSame(MyBlock::class, $body['meta']['className'] ?? null);
        $this->assertNotContains($newID, [$this->aID, $this->bID, $this->cID]);
        $block = MyBlock::get()->byID($newID);
        $this->assertNotNull($block);
        $this->assertSame($this->areaID, (int) $block->ParentID);
        $this->assertSame('Made by API', $block->MyField);
        $this->assertCount(4, $this->areaSorts());
        $this->assertNull($this->liveBlock($newID));
    }

    public function testPostOfBaseElementIsClassNotAllowed(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("elemental/elemental-areas/{$this->areaID}/elements", ['ClassName' => BaseElement::class]);
        $this->assertApiError($response, 422, 'class_not_allowed');
        $this->assertCount(3, $this->areaSorts());
    }

    public function testBatchPatchOfTheAreaListReordersTheBlocks(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("elemental/elemental-areas/{$this->areaID}/elements", ['items' => [['ID' => $this->cID, 'Sort' => 1]]]);
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertSame($this->cID, $body['items'][0]['ID'] ?? null);
        $this->assertSame([$this->cID => 1, $this->aID => 2, $this->bID => 3], $this->areaSorts());
    }

    public function testSingleBlockPatchWithSortIsNotWritable(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("elemental/elements/{$this->cID}", ['Sort' => 1]);
        $this->assertApiError($response, 422, 'field_not_writable', 'Sort');
        $this->assertSame([$this->aID => 1, $this->bID => 2, $this->cID => 3], $this->areaSorts());
    }

    public function testPublishMakesADraftBlockLive(): void
    {
        $this->assertNull($this->liveBlock($this->aID));
        $this->actAs('editor');
        $response = $this->apiPost("elemental/elements/{$this->aID}:publish", new stdClass());
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertSame($this->aID, $body['ID'] ?? null);
        $this->assertSame('published', $body['meta']['status'] ?? null);
        $this->assertNotNull($this->liveBlock($this->aID));
        $this->assertSame('Block one', $this->liveBlock($this->aID)->Title);
    }

    public function testUnpublishRemovesTheBlockFromLiveAndKeepsTheDraft(): void
    {
        $this->publish($this->aID);
        $this->actAs('editor');
        $response = $this->apiPost("elemental/elements/{$this->aID}:unpublish", new stdClass());
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertSame('draft', $body['meta']['status'] ?? null);
        $this->assertNull($this->liveBlock($this->aID));
        $this->assertNotNull($this->draftBlock($this->aID));
    }

    public function testDuplicateAnswers201WithADraftCopyRightAfterTheOriginal(): void
    {
        $this->publish($this->bID);
        $this->actAs('editor');
        $response = $this->apiPost("elemental/elements/{$this->bID}:duplicate", new stdClass());
        $this->assertSame(201, $response->getStatusCode());
        $body = $this->decode($response);
        $newID = $body['ID'] ?? 0;
        $this->assertSame(1, preg_match('#/admin/api/elemental/elements/(\d+)$#', (string) $response->getHeader('Location'), $matches));
        $this->assertSame($newID, (int) $matches[1]);
        $this->assertNotContains($newID, [$this->aID, $this->bID, $this->cID]);
        $this->assertSame(ElementContent::class, $body['meta']['className'] ?? null);
        $this->assertSame('draft', $body['meta']['status'] ?? null);
        $this->assertSame([$this->aID => 1, $this->bID => 2, $newID => 3, $this->cID => 4], $this->areaSorts());
        $this->assertNull($this->liveBlock($newID));
        $this->assertSame(ElementalApiTest::HTML, $this->draftBlock($newID)->HTML);
    }

    public function testArchiveRemovesAPublishedBlockFromDraftAndLiveAndAnswers204(): void
    {
        $this->publish($this->aID);
        $this->assertNotNull($this->liveBlock($this->aID));
        $this->actAs('editor');
        $response = $this->apiPost("elemental/elements/{$this->aID}:archive", new stdClass());
        $this->assertSame(204, $response->getStatusCode());
        $this->assertNull($this->draftBlock($this->aID));
        $this->assertNull($this->liveBlock($this->aID));
        $this->assertSame([$this->bID, $this->cID], array_keys($this->areaSorts()));
    }

    public static function provideViewerWriteIsForbidden(): array
    {
        return [
            'create' => [
                'method' => 'POST',
                'path' => 'elemental/elemental-areas/{area}/elements',
                'body' => ['ClassName' => MyBlock::class],
            ],
            'batch reorder' => [
                'method' => 'PATCH',
                'path' => 'elemental/elemental-areas/{area}/elements',
                'body' => ['items' => [['ID' => '{a}', 'Sort' => 3]]],
            ],
            'block patch' => [
                'method' => 'PATCH',
                'path' => 'elemental/elements/{a}',
                'body' => ['MyField' => 'Changed'],
            ],
            'publish' => [
                'method' => 'POST',
                'path' => 'elemental/elements/{a}:publish',
                'body' => [],
            ],
            'unpublish' => [
                'method' => 'POST',
                'path' => 'elemental/elements/{a}:unpublish',
                'body' => [],
            ],
            'duplicate' => [
                'method' => 'POST',
                'path' => 'elemental/elements/{a}:duplicate',
                'body' => [],
            ],
            'archive' => [
                'method' => 'POST',
                'path' => 'elemental/elements/{a}:archive',
                'body' => [],
            ],
        ];
    }

    #[DataProvider('provideViewerWriteIsForbidden')]
    public function testViewerWriteIsForbidden(string $method, string $path, array $body): void
    {
        $this->publish($this->aID);
        $path = str_replace(['{area}', '{a}'], [(string) $this->areaID, (string) $this->aID], $path);
        if (isset($body['items'][0]['ID'])) {
            $body['items'][0]['ID'] = $this->aID;
        }
        $payload = $body === [] ? new stdClass() : $body;
        $this->actAs('viewer');
        $response = $method === 'POST' ? $this->apiPost($path, $payload) : $this->apiPatch($path, $payload);
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertCount(3, $this->areaSorts());
        $this->assertSame([$this->aID => 1, $this->bID => 2, $this->cID => 3], $this->areaSorts());
        $this->assertEmpty($this->draftBlock($this->aID)->MyField);
        $this->assertNotNull($this->liveBlock($this->aID));
    }

    public function testViewerWhoCannotViewThePageGets404ForTheAreaAndItsBlocks(): void
    {
        $this->actAs('viewer');
        $response = $this->apiGet("elemental/elemental-areas/{$this->areaID}/elements");
        $this->assertSame(200, $response->getStatusCode());
        $this->logInWithPermission('ADMIN');
        $group = Group::create(['Title' => 'Hidden from viewer']);
        $group->write();
        $page = BlocksPage::get()->byID($this->pageID);
        $page->CanViewType = 'OnlyTheseUsers';
        $page->write();
        $page->ViewerGroups()->add($group);
        $this->logOut();
        $this->actAs('viewer');
        $this->assertApiError($this->apiGet("elemental/elemental-areas/{$this->areaID}/elements"), 404, 'not_found');
        $this->assertApiError($this->apiGet("elemental/elemental-areas/{$this->areaID}"), 404, 'not_found');
    }

    public function testPageWithNoAreaHasNoLayoutEntryAndItsSchemaStillLoads(): void
    {
        DB::prepared_query('UPDATE "BlocksPage" SET "ElementalAreaID" = 0 WHERE "ID" = ?', [$this->pageID]);
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertSame([], $this->findLayoutFields($body['schema']['fields'] ?? []));
    }

    public function testReadonlyTransformationOutsideTheServedFormStillBuildsReadonlyBlocks(): void
    {
        $this->actAs('admin');
        $page = BlocksPage::get()->byID($this->pageID);
        $field = ElementalAreaField::create('ElementalArea', $page->ElementalArea(), []);
        Form::create(null, 'EditForm', FieldList::create($field), FieldList::create());
        $readonly = $field->performReadonlyTransformation();
        $this->assertInstanceOf(CompositeField::class, $readonly);
        $this->assertNotInstanceOf(ElementalAreaField::class, $readonly);
        $this->assertSame('ElementalArea', $readonly->getName());
    }

    public function testAreaAllowedChildTypesAnswerOnlyTheElementsRelation(): void
    {
        $editor = Member::get()->filter('Email', 'editor@example.com')->first();
        $this->logInWithPermission('ADMIN');
        $orphan = ElementalArea::create();
        $orphan->write();
        $area = ElementalArea::get()->byID($this->areaID);
        $types = $area->getApiRelationChildTypes('Elements', $editor);
        $this->assertIsArray($types);
        $this->assertContains(MyBlock::class, $types);
        $this->assertContains(ElementContent::class, $types);
        $this->assertNotContains(BaseElement::class, $types);
        $this->assertNull($area->getApiRelationChildTypes('Other', $editor));
        $this->assertSame([], $orphan->getApiRelationChildTypes('Elements', $editor));
    }

    private function makeBlock(string $class, array $data): int
    {
        $block = $class::create($data + ['ParentID' => $this->areaID]);
        $block->write();
        return $block->ID;
    }

    private function publish(int $id): void
    {
        $this->logInWithPermission('ADMIN');
        BaseElement::get()->byID($id)->publishRecursive();
        $this->logOut();
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }

    private function findLayoutFields(array $fields): array
    {
        $found = [];
        foreach ($fields as $field) {
            if (isset($field['data']['layout'])) {
                $found[] = $field;
            }
            $found = array_merge($found, $this->findLayoutFields($field['children'] ?? []));
        }
        return $found;
    }

    private function areaSorts(): array
    {
        $sorts = [];
        foreach (BaseElement::get()->filter('ParentID', $this->areaID)->sort('Sort') as $block) {
            $sorts[(int) $block->ID] = (int) $block->Sort;
        }
        return $sorts;
    }

    private function liveBlock(int $id): ?BaseElement
    {
        return Versioned::get_by_stage(BaseElement::class, Versioned::LIVE)->byID($id);
    }

    private function draftBlock(int $id): ?BaseElement
    {
        return Versioned::get_by_stage(BaseElement::class, Versioned::DRAFT)->byID($id);
    }
}
