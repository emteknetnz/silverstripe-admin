<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\SchemaFormBuildTest\OwnKeysPage;
use SilverStripe\Admin\Tests\Api\SchemaFormBuildTest\ParentRuleExtension;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;

class SchemaFormBuildTest extends PageApiTestCase
{
    private const SETTINGS_SCHEMA = '/schema?variant=settings';

    protected static $extra_dataobjects = [
        OwnKeysPage::class,
    ];

    protected static $required_extensions = [
        SiteTree::class => [ParentRuleExtension::class],
    ];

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

    /**
     * @return array<int, array>
     */
    private function findParentFields(HTTPResponse $response): array
    {
        return array_values(array_filter(
            $this->walkFields($this->decode($response)['schema']['fields']),
            fn (array $field) => $field['name'] === 'ParentID' && ($field['schemaType'] ?? '') !== 'Structural'
        ));
    }

    private function readSettingsSchema(SiteTree $page): HTTPResponse
    {
        $response = $this->apiGet($this->pageUrl($page, SchemaFormBuildTest::SETTINGS_SCHEMA), 'form-schema');
        $this->assertStatus(200, $response);
        return $response;
    }

    private function readFormNames(HTTPResponse $response): array
    {
        $id = $response->getHeader('X-Request-Id');
        foreach (Probe::collected() as $line) {
            if ($line['type'] === 'request' && ($line['rid'] ?? null) === $id) {
                return $line['notes']['forms'];
            }
        }
        $this->fail("No request line in the probe for request $id");
    }

    private function assertNamesMoveOperation(array $fields): void
    {
        $this->assertCount(1, $fields);
        $this->assertSame('move', $fields[0]['data']['picker']['operation'] ?? null);
        $this->assertFalse($fields[0]['readOnly']);
    }

    private function configureMove(array $changes): void
    {
        $operations = Config::inst()->get(OperationRegistry::class, 'operations');
        foreach ($operations as $index => $operation) {
            if ($operation['name'] === 'move' && in_array(SiteTree::class, $operation['classes'], true)) {
                $operations[$index] = array_merge($operation, $changes);
            }
        }
        Config::modify()->set(OperationRegistry::class, 'operations', $operations);
    }

    private function addPlacingVariant(): void
    {
        $entries = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($entries as $index => $entry) {
            if ($entry['class'] === SiteTree::class) {
                $entries[$index]['variants']['placing'] = ['method' => 'getSettingsFields'];
            }
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $entries);
    }

    private function serveOwnKeysPage(): void
    {
        $entries = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($entries as $index => $entry) {
            if ($entry['class'] === SiteTree::class) {
                $entries[$index]['exclude'] = array_values(array_diff($entry['exclude'], [OwnKeysPage::class]));
            }
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $entries);
    }

    private function assertSchemaAgreesWithRoute(SiteTree $page, bool $isAllowed, ?string $errorField): void
    {
        $fields = $this->findParentFields($this->readSettingsSchema($page));
        if ($isAllowed) {
            $this->assertNamesMoveOperation($fields);
        } else {
            foreach ($fields as $field) {
                $this->assertTrue($field['readOnly']);
                $this->assertArrayNotHasKey('operation', $field['data']['picker'] ?? []);
            }
        }
        $target = $this->createPage('Target');
        $parentID = (int) $this->storedDraft($page->ID)->ParentID;
        $response = $this->sendOperation($page, 'move', ['ParentID' => $target->ID]);
        if ($isAllowed) {
            $this->assertStatus(200, $response);
            $this->assertEquals($target->ID, $this->storedDraft($page->ID)->ParentID);
        } else {
            $this->assertSingleError(403, 'forbidden', $response, $errorField);
            $this->assertEquals($parentID, $this->storedDraft($page->ID)->ParentID);
        }
    }

    public static function provideSettingsSchemaBuildsTwoForms(): array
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

    #[DataProvider('provideSettingsSchemaBuildsTwoForms')]
    public function testSettingsSchemaBuildsTwoForms(bool $isRootPage): void
    {
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID);
        $page = $isRootPage ? $parent : $child;
        $this->actAs('editor');
        $response = $this->readSettingsSchema($page);
        $this->assertSame(["ApiForm_pages_{$page->ID}", "ApiForm_pages_{$page->ID}"], $this->readFormNames($response));
        $this->assertNamesMoveOperation($this->findParentFields($response));
    }

    public static function provideMoveInSchemaAgreesWithRoute(): array
    {
        return [
            'user who may move' => [
                'role' => 'editor',
                'extra' => [],
                'rules' => [],
                'isAllowed' => true,
                'errorField' => null,
            ],
            'user who may not move' => [
                'role' => 'viewer',
                'extra' => [],
                'rules' => [],
                'isAllowed' => false,
                'errorField' => 'ParentID',
            ],
            'read-only record' => [
                'role' => 'editor',
                'extra' => ['CanEditType' => 'OnlyTheseUsers'],
                'rules' => [],
                'isAllowed' => false,
                'errorField' => null,
            ],
            'form that makes the field read-only itself' => [
                'role' => 'editor',
                'extra' => [],
                'rules' => ['settings' => 'readonly'],
                'isAllowed' => false,
                'errorField' => 'ParentID',
            ],
            'form that disables the field itself' => [
                'role' => 'editor',
                'extra' => [],
                'rules' => ['settings' => 'disabled'],
                'isAllowed' => false,
                'errorField' => 'ParentID',
            ],
        ];
    }

    #[DataProvider('provideMoveInSchemaAgreesWithRoute')]
    public function testMoveInSchemaAgreesWithRoute(
        string $role,
        array $extra,
        array $rules,
        bool $isAllowed,
        ?string $errorField
    ): void {
        Config::modify()->set(ParentRuleExtension::class, 'rules', $rules);
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID, \Page::class, $extra);
        $this->actAs($role);
        $this->assertSchemaAgreesWithRoute($child, $isAllowed, $errorField);
    }

    public function testReadOnlyFormNamesNoOperationWhenCanMethodPasses(): void
    {
        $this->configureMove(['can' => 'canView']);
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID, \Page::class, ['CanEditType' => 'OnlyTheseUsers']);
        $this->actAs('editor');
        $this->assertSchemaAgreesWithRoute($child, false, 'ParentID');
    }

    public static function provideModelWithOwnWritableFieldsDecides(): array
    {
        return [
            'model refuses the field that the form offers' => [
                'ownKeys' => ['ShowInMenus'],
                'rules' => [],
                'isAllowed' => false,
                'errorField' => 'ParentID',
            ],
            'model offers the field that the form refuses' => [
                'ownKeys' => ['ParentID'],
                'rules' => ['settings' => 'readonly'],
                'isAllowed' => true,
                'errorField' => null,
            ],
        ];
    }

    #[DataProvider('provideModelWithOwnWritableFieldsDecides')]
    public function testModelWithOwnWritableFieldsDecides(
        array $ownKeys,
        array $rules,
        bool $isAllowed,
        ?string $errorField
    ): void {
        $this->serveOwnKeysPage();
        Config::modify()->set(OwnKeysPage::class, 'own_keys', $ownKeys);
        Config::modify()->set(ParentRuleExtension::class, 'rules', $rules);
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID, OwnKeysPage::class);
        $this->actAs('editor');
        $this->assertSchemaAgreesWithRoute($child, $isAllowed, $errorField);
    }

    public static function provideOperationOfAnotherVariantUsesItsOwnForm(): array
    {
        return [
            'own variant refuses, served variant offers' => [
                'rules' => ['placing' => 'readonly'],
                'isAllowed' => false,
                'errorField' => 'ParentID',
            ],
            'own variant offers, served variant refuses' => [
                'rules' => ['settings' => 'readonly'],
                'isAllowed' => true,
                'errorField' => null,
            ],
        ];
    }

    #[DataProvider('provideOperationOfAnotherVariantUsesItsOwnForm')]
    public function testOperationOfAnotherVariantUsesItsOwnForm(
        array $rules,
        bool $isAllowed,
        ?string $errorField
    ): void {
        $this->addPlacingVariant();
        $this->configureMove(['variant' => 'placing']);
        Config::modify()->set(ParentRuleExtension::class, 'rules', $rules);
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID);
        $this->actAs('editor');
        $this->assertSchemaAgreesWithRoute($child, $isAllowed, $errorField);
    }

    public static function provideEveryDeclaredFieldMustBeWritable(): array
    {
        return [
            'second field is writable in the form' => [
                'fields' => ['ParentID', 'ShowInMenus'],
                'isAllowed' => true,
                'errorField' => null,
            ],
            'second field is not in the form' => [
                'fields' => ['ParentID', 'MetaDescription'],
                'isAllowed' => false,
                'errorField' => 'MetaDescription',
            ],
        ];
    }

    #[DataProvider('provideEveryDeclaredFieldMustBeWritable')]
    public function testEveryDeclaredFieldMustBeWritable(array $fields, bool $isAllowed, ?string $errorField): void
    {
        $this->configureMove(['fields' => $fields]);
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID);
        $this->actAs('editor');
        $this->assertSchemaAgreesWithRoute($child, $isAllowed, $errorField);
    }

    public function testOperationRouteBuildsTheFormWhenTheRequestNamesItsVariant(): void
    {
        $parent = $this->createPage('Parent');
        $child = $this->createPage('Child', $parent->ID);
        $other = $this->createPage('Other');
        $this->actAs('editor');
        $response = $this->sendOperation($child, 'move', ['ParentID' => $other->ID], query: '?variant=settings');
        $this->assertStatus(200, $response);
        $this->assertEquals($other->ID, $this->storedDraft($child->ID)->ParentID);
    }
}
