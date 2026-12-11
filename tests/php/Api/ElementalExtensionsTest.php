<?php

namespace SilverStripe\Admin\Tests\Api;

use BlocksPage;
use DNADesign\Elemental\Forms\ElementalAreaField;
use DNADesign\Elemental\Models\BaseElement;
use MyBlock;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Core\Config\Config;
use SilverStripe\Versioned\Versioned;

class ElementalExtensionsTest extends ApiTestCase
{
    private const EXTENSION_PATTERN = '#/_resources/app/client/dist/BlockExtension\.js\?h=[0-9a-f]{12}$#';

    private const SHARE_PATTERN = '#/_resources/app/client/dist/ShareButton\.js\?h=[0-9a-f]{12}$#';

    private const ADD_PATTERN = '#/_resources/vendor/dnadesign/silverstripe-elemental/client/dist/esm/AddBlockButton\.js\?h=[0-9a-f]{12}$#';

    private int $pageID = 0;

    private int $areaID = 0;

    private int $firstBlockID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Versioned::set_stage(Versioned::DRAFT);
        $this->logInWithPermission('ADMIN');
        $page = BlocksPage::create(['Title' => 'Elemental extensions page', 'URLSegment' => 'elemental-extensions-page']);
        $page->write();
        $this->assertGreaterThan(0, $page->ElementalAreaID);
        $this->pageID = $page->ID;
        $this->areaID = (int) $page->ElementalAreaID;
        $this->firstBlockID = $this->makeBlock('Block one', 1);
        $this->makeBlock('Block two', 2);
        $this->logOut();
    }

    public function testBlockListRowsCarryTheBlockExtensionEqualToTheSingleBlock(): void
    {
        Config::modify()->merge(ComponentRegistry::class, BaseElement::class, [
            'extensions' => ['app-block-extension' => 'app/client/dist/BlockExtension.js'],
        ]);
        $this->actAs('editor');
        $response = $this->apiGet("elemental/elemental-areas/{$this->areaID}/elements");
        $this->assertSame(200, $response->getStatusCode());
        $items = json_decode($response->getBody(), true)['items'] ?? [];
        $this->assertCount(2, $items);
        foreach ($items as $item) {
            $extensions = $item['meta']['extensions'] ?? null;
            $this->assertIsArray($extensions);
            $this->assertCount(1, $extensions);
            $this->assertMatchesRegularExpression(ElementalExtensionsTest::EXTENSION_PATTERN, $extensions[0]);
        }
        $single = json_decode($this->apiGet("elemental/elements/{$this->firstBlockID}")->getBody(), true);
        $this->assertSame($single['meta']['extensions'] ?? null, $items[0]['meta']['extensions']);
    }

    public function testBlockListRowWhoseClassHasNoExtensionCarriesAnEmptyList(): void
    {
        Config::modify()->merge(ComponentRegistry::class, BaseElement::class, [
            'extensions' => ['app-block-extension' => null],
        ]);
        $this->actAs('editor');
        $response = $this->apiGet("elemental/elemental-areas/{$this->areaID}/elements");
        $this->assertSame(200, $response->getStatusCode());
        $items = json_decode($response->getBody(), true)['items'] ?? [];
        $this->assertCount(2, $items);
        foreach ($items as $item) {
            $this->assertArrayHasKey('extensions', $item['meta']);
            $this->assertSame([], $item['meta']['extensions']);
        }
    }

    public function testNullEntryLeavesOnlyTheShareButtonInTheToolbarSlot(): void
    {
        Config::modify()->merge(ComponentRegistry::class, ElementalAreaField::class, [
            'slots' => ['toolbar' => [
                'app-share-button' => 'app/client/dist/ShareButton.js',
                'elemental-add-block-button' => null,
            ]],
        ]);
        $field = $this->getLayoutField();
        $this->assertSame(['area' => $this->areaID], $field['data']['layout']);
        $this->assertSame(['toolbar'], array_keys($field['data']['slots'] ?? []));
        $toolbar = $field['data']['slots']['toolbar'];
        $this->assertCount(1, $toolbar);
        $this->assertMatchesRegularExpression(ElementalExtensionsTest::SHARE_PATTERN, $toolbar[0]);
        foreach ($toolbar as $url) {
            $this->assertDoesNotMatchRegularExpression(ElementalExtensionsTest::ADD_PATTERN, $url);
        }
    }

    public function testWithoutTheNullEntryTheToolbarSlotHoldsTheAddButtonThenTheShareButton(): void
    {
        Config::modify()->merge(ComponentRegistry::class, ElementalAreaField::class, [
            'slots' => ['toolbar' => [
                'app-share-button' => 'app/client/dist/ShareButton.js',
                'elemental-add-block-button' => 'dnadesign/silverstripe-elemental:client/dist/esm/AddBlockButton.js',
            ]],
        ]);
        $field = $this->getLayoutField();
        $toolbar = $field['data']['slots']['toolbar'] ?? [];
        $this->assertCount(2, $toolbar);
        $this->assertMatchesRegularExpression(ElementalExtensionsTest::ADD_PATTERN, $toolbar[0]);
        $this->assertMatchesRegularExpression(ElementalExtensionsTest::SHARE_PATTERN, $toolbar[1]);
    }

    private function getLayoutField(): array
    {
        $this->actAs('editor');
        $body = json_decode($this->apiGet("cms/pages/{$this->pageID}/schema")->getBody(), true);
        $layout = $this->findLayoutFields($body['schema']['fields'] ?? []);
        $this->assertCount(1, $layout);
        return $layout[0];
    }

    private function makeBlock(string $title, int $sort): int
    {
        $block = MyBlock::create(['Title' => $title, 'Sort' => $sort, 'ParentID' => $this->areaID]);
        $block->write();
        return $block->ID;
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
}
