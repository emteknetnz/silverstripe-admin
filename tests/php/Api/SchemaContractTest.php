<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\Admin\Api\ApiFieldNames;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Api\UnsupportedField;
use SilverStripe\AssetAdmin\Forms\UploadField;
use SilverStripe\Admin\Tests\Api\SchemaContractTest\SchemaKeysRecord;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\ListboxField;
use SilverStripe\Forms\TextField;
use SilverStripe\LinkField\Models\FileLink;
use SilverStripe\Security\Member;

class SchemaContractTest extends ApiTestCase
{
    protected static $extra_dataobjects = [SchemaKeysRecord::class];

    private int $recordID = 0;

    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->merge(ResourceRegistry::class, 'served_classes', [
            ['class' => SchemaKeysRecord::class, 'module' => 'schema-test', 'name' => 'schema-keys-records'],
        ]);
        $record = SchemaKeysRecord::create(['Title' => 'Keys Title']);
        $record->write();
        $this->recordID = $record->ID;
        $page = Page::create(['Title' => 'Schema Page', 'URLSegment' => 'schema-page', 'Content' => '<p>Hello</p>']);
        $page->write();
        $this->pageID = $page->ID;
    }

    public function testSchemaWithNoHeaderHoldsSchemaAndStateWithValues(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayHasKey('schema', $body);
        $this->assertArrayHasKey('state', $body);
        $entries = $this->findFields($body['state']['fields'] ?? [], 'Content');
        $this->assertCount(1, $entries);
        $this->assertStringContainsString('Hello', (string) ($entries[0]['value'] ?? ''));
    }

    public function testSentHeaderIsIgnored(): void
    {
        $this->actAs('editor');
        $plain = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $withHeader = $this->apiGet("cms/pages/{$this->pageID}/schema", [], ['X-Formschema-Request' => 'schema']);
        $this->assertSame(200, $plain->getStatusCode());
        $this->assertSame(200, $withHeader->getStatusCode());
        $this->assertSame($this->decode($plain), $this->decode($withHeader));
        $this->assertArrayHasKey('state', $this->decode($withHeader));
    }

    public function testSettingsVariantNamesMultiSelectsByApiKey(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema", ['variant' => 'settings']);
        $body = $this->decode($response);
        $schemaFields = $body['schema']['fields'] ?? [];
        $stateFields = $body['state']['fields'] ?? [];
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $this->findFields($schemaFields, 'ViewerMembers'));
        $this->assertCount(0, $this->findFields($schemaFields, 'ViewerMembers[]'));
        $this->assertCount(1, $this->findFields($schemaFields, 'EditorMembers'));
        $this->assertCount(0, $this->findFields($schemaFields, 'EditorMembers[]'));
        $this->assertCount(1, $this->findFields($schemaFields, 'ParentID'));
        $this->assertCount(1, $this->findFields($stateFields, 'ViewerMembers'));
        $this->assertCount(1, $this->findFields($stateFields, 'ParentID'));
    }

    public function testHasOneFieldIsNamedWithIDAndManyManyKeepsItsName(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("schema-test/schema-keys-records/{$this->recordID}/schema");
        $body = $this->decode($response);
        $schemaFields = $body['schema']['fields'] ?? [];
        $stateFields = $body['state']['fields'] ?? [];
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $this->findFields($schemaFields, 'ImageID'));
        $this->assertCount(0, $this->findFields($schemaFields, 'Image'));
        $this->assertCount(1, $this->findFields($schemaFields, 'Groups'));
        $this->assertCount(0, $this->findFields($schemaFields, 'Groups[]'));
        $this->assertCount(1, $this->findFields($stateFields, 'ImageID'));
        $this->assertCount(0, $this->findFields($stateFields, 'Image'));
        $this->assertCount(1, $this->findFields($stateFields, 'Groups'));
    }

    public function testFieldIDsAreUniqueAndCompositeTakesGroupSuffix(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("schema-test/schema-keys-records/{$this->recordID}/schema");
        $body = $this->decode($response);
        $schemaFields = $body['schema']['fields'] ?? [];
        $stateFields = $body['state']['fields'] ?? [];
        $this->assertSame(200, $response->getStatusCode());
        $titles = $this->findFields($schemaFields, 'Title');
        $leaves = array_values(array_filter($titles, fn (array $field) => ($field['schemaType'] ?? null) !== 'Structural'));
        $groups = array_values(array_filter($titles, fn (array $field) => ($field['schemaType'] ?? null) === 'Structural'));
        $this->assertCount(1, $leaves);
        $this->assertCount(1, $groups);
        $leafID = $leaves[0]['id'] ?? '';
        $this->assertSame($leafID . '_Group', $groups[0]['id'] ?? null);
        $this->assertStringEndsWith('_Title', $leafID);
        $schemaIDs = $this->collectIDs($schemaFields);
        $this->assertSame(count($schemaIDs), count(array_unique($schemaIDs)));
        $stateIDs = array_column($stateFields, 'id');
        $this->assertNotEmpty($stateIDs);
        $this->assertSame(count($stateIDs), count(array_unique($stateIDs)));
        $leafEntries = array_values(array_filter($stateFields, fn (array $entry) => ($entry['id'] ?? null) === $leafID));
        $this->assertCount(1, $leafEntries);
        $this->assertSame('Keys Title', $leafEntries[0]['value'] ?? null);
        $groupEntries = array_filter($stateFields, fn (array $entry) => ($entry['id'] ?? null) === $leafID . '_Group');
        $this->assertCount(1, $groupEntries);
    }

    public function testNewLinkSchemaNamesHasOneUploadFieldWithID(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('linkfield/links/new/schema', ['context' => ['class' => FileLink::class]]);
        $body = $this->decode($response);
        $schemaFields = $body['schema']['fields'] ?? [];
        $stateFields = $body['state']['fields'] ?? [];
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $this->findFields($schemaFields, 'FileID'));
        $this->assertCount(0, $this->findFields($schemaFields, 'File'));
        $this->assertCount(1, $this->findFields($stateFields, 'FileID'));
        $this->assertCount(0, $this->findFields($stateFields, 'File'));
    }

    public function testComponentFileStaysOnFieldsThatHadIt(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('linkfield/links/new/schema', ['context' => ['class' => FileLink::class]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        foreach (['LinkText', 'OpenInNew'] as $name) {
            $fields = $this->findFields($body['schema']['fields'] ?? [], $name);
            $this->assertCount(1, $fields);
            $this->assertIsString($fields[0]['componentFile'] ?? null);
            $this->assertMatchesRegularExpression('#\.js(\?|$)#', $fields[0]['componentFile']);
        }
    }

    public function testMemberSchemaWithNoHeaderGivesNullPasswordValue(): void
    {
        $this->actAs('admin');
        $admin = Member::get()->filter('Email', 'admin@example.com')->first();
        $admin->Password = 'Schema-Test-Password-1';
        $admin->write();
        $response = $this->apiGet("framework/members/{$admin->ID}/schema");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $entries = $this->findFields($body['state']['fields'] ?? [], 'Password');
        $this->assertCount(1, $entries);
        $this->assertArrayHasKey('value', $entries[0]);
        $this->assertNull($entries[0]['value']);
    }

    public function testMemberLayoutEntrySurvivesTheRename(): void
    {
        $this->actAs('admin');
        $adminID = Member::get()->filter('Email', 'admin@example.com')->first()->ID;
        $response = $this->apiGet("framework/members/{$adminID}/schema");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'LoginSessions');
        $this->assertCount(1, $fields);
        $this->assertSame('Structural', $fields[0]['schemaType'] ?? null);
        $this->assertSame(['member' => $adminID], $fields[0]['data']['layout'] ?? null);
    }

    public function testRecordlessFormWithNoHeaderHoldsStateAndKeepsNames(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('admin/forms/editor-internal-link/schema');
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayHasKey('state', $body);
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'PageID');
        $this->assertCount(1, $fields);
        $this->assertSame('ApiTreePicker', $fields[0]['component'] ?? null);
        $this->assertCount(1, $this->findFields($body['state']['fields'] ?? [], 'PageID'));
    }

    public function testMapNamesDbHasOneAndManyManyFieldsAndLeavesOthersOut(): void
    {
        $form = $this->createMapForm(true);
        $this->assertEquals(['Title' => 'Title', 'Image' => 'ImageID', 'Groups' => 'Groups'], ApiFieldNames::singleton()->map($form));
    }

    public function testMapGivesNoKeyForSecretUnsupportedFieldOrFormWithNoRecord(): void
    {
        $secretForm = Form::create(null, 'SecretForm', FieldList::create(UnsupportedField::create('Title', 'Title')->setIsSecret(true)), FieldList::create());
        $secretForm->loadDataFrom(SchemaKeysRecord::get()->byID($this->recordID));
        $this->assertSame([], ApiFieldNames::singleton()->map($secretForm));
        $this->assertSame([], ApiFieldNames::singleton()->map($this->createMapForm(false)));
    }

    public function testKeyAndFormNameTranslateBothWays(): void
    {
        $form = $this->createMapForm(true);
        $names = ApiFieldNames::singleton();
        $this->assertSame('ImageID', $names->toApiKey($form, 'Image'));
        $this->assertSame('Groups', $names->toApiKey($form, 'Groups'));
        $this->assertNull($names->toApiKey($form, 'Other'));
        $this->assertSame('Image', $names->toFormName($form, 'ImageID'));
        $this->assertSame('Title', $names->toFormName($form, 'Title'));
        $this->assertNull($names->toFormName($form, 'Image'));
    }

    private function createMapForm(bool $withRecord): Form
    {
        $form = Form::create(
            null,
            'MapTestForm',
            FieldList::create(
                TextField::create('Title'),
                UploadField::create('Image'),
                ListboxField::create('Groups', 'Groups', []),
                TextField::create('Other')
            ),
            FieldList::create()
        );
        if ($withRecord) {
            $form->loadDataFrom(SchemaKeysRecord::get()->byID($this->recordID));
        }
        return $form;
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

    private function collectIDs(array $fields): array
    {
        $ids = [];
        foreach ($fields as $field) {
            if (isset($field['id'])) {
                $ids[] = $field['id'];
            }
            $ids = array_merge($ids, $this->collectIDs($field['children'] ?? []));
        }
        return $ids;
    }
}
