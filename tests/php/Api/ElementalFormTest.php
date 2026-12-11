<?php

namespace SilverStripe\Admin\Tests\Api;

use BlocksPage;
use DNADesign\Elemental\Models\BaseElement;
use MyBlock;
use SilverStripe\Versioned\Versioned;

class ElementalFormTest extends ApiTestCase
{
    private int $blockID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Versioned::set_stage(Versioned::DRAFT);
        $this->logInWithPermission('ADMIN');
        $page = BlocksPage::create(['Title' => 'Elemental form page', 'URLSegment' => 'elemental-form-page']);
        $page->write();
        $this->assertGreaterThan(0, $page->ElementalAreaID);
        $block = MyBlock::create(['Title' => 'Block one', 'MyField' => 'good', 'ParentID' => $page->ElementalAreaID, 'Sort' => 1]);
        $block->write();
        $this->blockID = $block->ID;
        $this->logOut();
    }

    public function testBlockSchemaHoldsTheTitleAndShowTitleFieldsInsideTheTitleGroup(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("elemental/elements/{$this->blockID}/schema");
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $groups = $this->findGroups($body['schema']['fields'] ?? []);
        $this->assertCount(1, $groups);
        $children = $groups[0]['children'] ?? [];
        $this->assertSame(['Title', 'ShowTitle'], array_column($children, 'name'));
        $this->assertSame('Text', $children[0]['schemaType'] ?? null);
        $this->assertSame('Boolean', $children[1]['schemaType'] ?? null);
        $this->assertNotSame($children[0]['id'] ?? null, $groups[0]['id'] ?? null);
    }

    public function testPatchOfBadMyFieldIs422WithTheMessageOnMyFieldAndWritesNothing(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("elemental/elements/{$this->blockID}", ['MyField' => 'bad']);
        $this->assertApiError($response, 422, 'validation_failed', 'MyField');
        $body = json_decode($response->getBody(), true);
        $this->assertSame('My field cannot be bad', $body['errors'][0]['value'] ?? null);
        $this->assertSame('good', $this->draftBlock()->MyField);
    }

    public function testPatchOfTitleSavesTheBlockTitle(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("elemental/elements/{$this->blockID}", ['Title' => 'Renamed block']);
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertSame('Renamed block', $body['Title'] ?? null);
        $block = $this->draftBlock();
        $this->assertSame('Renamed block', $block->Title);
        $this->assertSame('good', $block->MyField);
    }

    public function testPatchOfMyFieldWithAnyOtherValueSaves(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("elemental/elements/{$this->blockID}", ['MyField' => 'fine']);
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertSame('fine', $body['MyField'] ?? null);
        $this->assertSame('fine', $this->draftBlock()->MyField);
    }

    private function findGroups(array $fields): array
    {
        $found = [];
        foreach ($fields as $field) {
            if (($field['component'] ?? null) === 'TextCheckboxGroupField') {
                $found[] = $field;
            }
            $found = array_merge($found, $this->findGroups($field['children'] ?? []));
        }
        return $found;
    }

    private function draftBlock(): ?BaseElement
    {
        return Versioned::get_by_stage(BaseElement::class, Versioned::DRAFT)->byID($this->blockID);
    }
}
