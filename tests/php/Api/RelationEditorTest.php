<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Forms\TextField;
use SilverStripe\Security\Group;
use SilverStripe\UserForms\Model\EditableFormField;
use SilverStripe\UserForms\Model\UserDefinedForm;
use SilverStripe\CMS\Model\SiteTree;

class RelationEditorTest extends ApiTestCase
{
    private const HASH = '\?h=[0-9a-f]{12}$';

    private const FIELD_ROWS = '#/_resources/vendor/silverstripe/userforms/client/dist/esm/FieldRows\.js' . self::HASH . '#';

    private const FIELD_ROWS_FILE = 'silverstripe/userforms:client/dist/esm/FieldRows.js';

    private const TEXT_FIELD_FILE = 'silverstripe/admin:client/dist/esm/fields/TextField.js';

    private const TEXTAREA_FIELD_FILE = 'silverstripe/admin:client/dist/esm/fields/TextareaField.js';

    private const TEXT_FIELD_PATTERN = '#/_resources/vendor/silverstripe/admin/client/dist/esm/fields/TextField\.js' . self::HASH . '#';

    private const TEXTAREA_FIELD_PATTERN = '#/_resources/vendor/silverstripe/admin/client/dist/esm/fields/TextareaField\.js' . self::HASH . '#';

    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = UserDefinedForm::create(['Title' => 'Editor Form', 'URLSegment' => 'relation-editor-form']);
        $page->write();
        $this->pageID = $page->ID;
    }

    public function testFieldsFieldKeepsGenericGridByDefault(): void
    {
        $this->actAs('admin');
        $grids = $this->findGrids('Fields');
        $this->assertCount(1, $grids);
        $this->assertArrayNotHasKey('componentFile', $grids[0]);
        $this->assertSame('Fields', $grids[0]['data']['relation']['name'] ?? null);
    }

    public function testRegisteredEditorReplacesFieldsGridAndKeepsGridContract(): void
    {
        Config::modify()->merge(ComponentRegistry::class, UserDefinedForm::class, ['relations' => ['Fields' => self::FIELD_ROWS_FILE]]);
        $this->actAs('admin');
        $grids = $this->findGrids('Fields');
        $relation = $grids[0]['data']['relation'] ?? [];
        $this->assertCount(1, $grids);
        $this->assertMatchesRegularExpression(self::FIELD_ROWS, $grids[0]['componentFile'] ?? '');
        $this->assertSame('Fields', $relation['name'] ?? null);
        $this->assertSame('has_many', $relation['kind'] ?? null);
        $this->assertSame("/admin/api/cms/pages/{$this->pageID}/fields", $relation['list'] ?? null);
        $this->assertSame('userforms/editable-form-fields', $relation['resource'] ?? null);
        $this->assertSame('Sort', $relation['sort'] ?? null);
    }

    public function testEmailRecipientsFieldKeepsGenericGrid(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $body = $this->decode($response);
        $grids = array_values(array_filter(
            $this->findFields($body['schema']['fields'] ?? [], 'EmailRecipients'),
            fn (array $field) => ($field['component'] ?? null) === 'RelationGrid'
        ));
        $this->assertCount(1, $grids);
        $this->assertArrayNotHasKey('componentFile', $grids[0]);
        $this->assertSame('EmailRecipients', $grids[0]['data']['relation']['name'] ?? null);
    }

    public function testPageRecordHasNoRowsEditorInFormBottomSlot(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}");
        $body = $this->decode($response);
        $list = $body['meta']['slots']['form-bottom'] ?? null;
        $this->assertSame(200, $response->getStatusCode());
        $this->assertIsArray($list);
        foreach ($list as $url) {
            $this->assertStringNotContainsString('FieldRows.js', $url);
        }
        $this->assertSame([], array_filter($list, fn ($url) => str_contains($url, 'FieldRows.js')));
    }

    public static function provideBadRelationEntryThrows(): array
    {
        return [
            'name that is not a relation' => [
                'class' => UserDefinedForm::class,
                'relation' => 'NotARelation',
            ],
            'has_one is not an editable relation' => [
                'class' => EditableFormField::class,
                'relation' => 'Parent',
            ],
            'class that is not a DataObject' => [
                'class' => TextField::class,
                'relation' => 'Fields',
            ],
        ];
    }

    #[DataProvider('provideBadRelationEntryThrows')]
    public function testBadRelationEntryThrows(string $class, string $relation): void
    {
        Config::modify()->merge(ComponentRegistry::class, $class, ['relations' => [$relation => self::TEXT_FIELD_FILE]]);
        try {
            ComponentRegistry::create()->resolveRelation(UserDefinedForm::class, 'Fields');
        } catch (LogicException $e) {
            $this->assertStringContainsString($class, $e->getMessage());
            $this->assertStringContainsString($relation, $e->getMessage());
            return;
        }
        $this->fail('No LogicException was thrown');
    }

    public function testParentClassEntryAppliesToSubclassAndUnregisteredRelationIsNull(): void
    {
        Config::modify()->merge(ComponentRegistry::class, SiteTree::class, ['relations' => ['BackLinks' => self::TEXT_FIELD_FILE]]);
        $registry = ComponentRegistry::create();
        $this->assertMatchesRegularExpression(self::TEXT_FIELD_PATTERN, $registry->resolveRelation(Page::class, 'BackLinks'));
        $this->assertNull($registry->resolveRelation(Page::class, 'VirtualPages'));
    }

    public function testNearestClassInChainWins(): void
    {
        Config::modify()->merge(ComponentRegistry::class, SiteTree::class, ['relations' => ['BackLinks' => self::TEXT_FIELD_FILE]]);
        Config::modify()->merge(ComponentRegistry::class, Page::class, ['relations' => ['BackLinks' => self::TEXTAREA_FIELD_FILE]]);
        $registry = ComponentRegistry::create();
        $this->assertMatchesRegularExpression(self::TEXTAREA_FIELD_PATTERN, $registry->resolveRelation(Page::class, 'BackLinks'));
        $this->assertMatchesRegularExpression(self::TEXT_FIELD_PATTERN, $registry->resolveRelation(SiteTree::class, 'BackLinks'));
    }

    public function testManyManyRelationIsAccepted(): void
    {
        Config::modify()->merge(ComponentRegistry::class, Group::class, ['relations' => ['Members' => self::TEXT_FIELD_FILE]]);
        $this->assertMatchesRegularExpression(self::TEXT_FIELD_PATTERN, ComponentRegistry::create()->resolveRelation(Group::class, 'Members'));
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

    private function findGrids(string $name): array
    {
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $this->assertSame(200, $response->getStatusCode());
        return array_values(array_filter(
            $this->findFields($this->decode($response)['schema']['fields'] ?? [], $name),
            fn (array $field) => ($field['component'] ?? null) === 'RelationGrid'
        ));
    }
}
