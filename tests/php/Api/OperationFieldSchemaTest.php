<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Api\OperationFieldSchemaTest\ReadOnlyParentExtension;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Core\Config\Config;

class OperationFieldSchemaTest extends PageApiTestCase
{
    private const SETTINGS_SCHEMA = '/schema?variant=settings';

    protected static $required_extensions = [
        SiteTree::class => [ReadOnlyParentExtension::class],
    ];

    private function readSchema(string $url): array
    {
        $response = $this->apiGet($url, 'form-schema');
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    private function readSettingsSchema(SiteTree $page): array
    {
        return $this->readSchema($this->pageUrl($page, OperationFieldSchemaTest::SETTINGS_SCHEMA));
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

    private function field(array $answer, string $name): array
    {
        $fields = array_values(array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => $field['name'] === $name && ($field['schemaType'] ?? '') !== 'Structural'
        ));
        $this->assertCount(1, $fields);
        return $fields[0];
    }

    private function assertReadOnlyPickerWithNoOperation(array $answer): void
    {
        $field = $this->field($answer, 'ParentID');
        $this->assertSame('ApiTreePicker', $field['component']);
        $this->assertTrue($field['readOnly']);
        $this->assertArrayNotHasKey('operation', $field['data']['picker']);
    }

    public static function provideSettingsParentIDNamesTheMoveOperation(): array
    {
        return [
            'page below a parent' => [
                'isRootPage' => false,
            ],
            'root page' => [
                'isRootPage' => true,
            ],
        ];
    }

    #[DataProvider('provideSettingsParentIDNamesTheMoveOperation')]
    public function testSettingsParentIDNamesTheMoveOperation(bool $isRootPage): void
    {
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID);
        $this->actAs('editor');
        $answer = $this->readSettingsSchema($isRootPage ? $parent : $child);
        $field = $this->field($answer, 'ParentID');
        $this->assertSame('ApiTreePicker', $field['component']);
        $this->assertFalse($field['readOnly']);
        $picker = $field['data']['picker'];
        ksort($picker);
        $this->assertSame(
            [
                'kind' => 'tree',
                'list' => '/admin/api/cms/pages',
                'multiple' => false,
                'operation' => 'move',
                'selected' => $isRootPage ? [] : [['ID' => (int) $parent->ID, 'Title' => 'Parent']],
            ],
            $picker
        );
        $this->assertTrue($this->field($answer, 'ParentType')['readOnly']);
    }

    public function testUserWhoMayNotEditThePageGetsNoOperation(): void
    {
        $parent = $this->createPage('Parent');
        $locked = $this->createPage('Locked', $parent->ID, \Page::class, ['CanEditType' => 'OnlyTheseUsers']);
        $this->actAs('editor');
        $this->assertReadOnlyPickerWithNoOperation($this->readSettingsSchema($locked));
    }

    public function testUserWhoMayNotReorganiseGetsNoParentID(): void
    {
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID);
        $this->actAs('viewer');
        $answer = $this->readSettingsSchema($child);
        $this->assertNotContains('ParentID', array_column($this->walkFields($answer['schema']['fields']), 'name'));
        $this->assertFalse($this->field($answer, 'ShowInMenus')['readOnly']);
    }

    public function testFormThatMakesTheParentReadOnlyGivesNoOperation(): void
    {
        Config::modify()->set(ReadOnlyParentExtension::class, 'is_parent_read_only', true);
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID);
        $this->actAs('editor');
        $answer = $this->readSettingsSchema($child);
        $this->assertReadOnlyPickerWithNoOperation($answer);
        $this->assertFalse($this->field($answer, 'ShowInMenus')['readOnly']);
        $response = $this->sendOperation($child, 'move', ['ParentID' => 0]);
        $this->assertSingleError(403, 'forbidden', $response, 'ParentID');
    }

    public static function provideFormThatIsNotOfTheSavedDraftNamesNoOperation(): array
    {
        return [
            'live stage' => [
                'isNewRecord' => false,
            ],
            'new record' => [
                'isNewRecord' => true,
            ],
        ];
    }

    #[DataProvider('provideFormThatIsNotOfTheSavedDraftNamesNoOperation')]
    public function testFormThatIsNotOfTheSavedDraftNamesNoOperation(bool $isNewRecord): void
    {
        $parent = $this->createPublishedPage('Parent');
        $child = $this->createPublishedPage('Child', $parent->ID);
        $this->actAs('editor');
        $url = $isNewRecord
            ? $this->pageUrl('new', OperationFieldSchemaTest::SETTINGS_SCHEMA . '&context[class]=Page')
            : $this->pageUrl($child, OperationFieldSchemaTest::SETTINGS_SCHEMA . '&stage=Live');
        $this->assertReadOnlyPickerWithNoOperation($this->readSchema($url));
    }

    public function testPatchOfTheParentIDIsStillRefused(): void
    {
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID);
        $other = $this->createPage('Other');
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->pageUrl($child, '?variant=settings'), ['ParentID' => $other->ID]);
        $this->assertSingleError(422, 'field_not_writable', $response, 'ParentID');
        $this->assertEquals($parent->ID, $this->storedDraft($child->ID)->ParentID);
    }

    public static function providePageTypeFieldSaysWhenTheTypeChanges(): array
    {
        return [
            'page the user may edit' => [
                'isLocked' => false,
            ],
            'page the user may not edit' => [
                'isLocked' => true,
            ],
        ];
    }

    #[DataProvider('providePageTypeFieldSaysWhenTheTypeChanges')]
    public function testPageTypeFieldSaysWhenTheTypeChanges(bool $isLocked): void
    {
        $page = $this->createPage('Page', 0, \Page::class, $isLocked ? ['CanEditType' => 'OnlyTheseUsers'] : []);
        $this->actAs('editor');
        $field = $this->field($this->readSettingsSchema($page), 'ClassName');
        $this->assertSame('The page type will be updated after the page is saved', $field['description']);
        $this->assertSame($isLocked, $field['readOnly']);
    }
}
