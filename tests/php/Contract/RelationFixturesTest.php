<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsAdmin;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsRecord;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsRow;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsSubRow;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsTag;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsTouchHandler;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Assets\File;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Group;
use SilverStripe\Security\Permission;
use SilverStripe\Security\SecurityToken;

class RelationFixturesTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        FieldsRecord::class,
        FieldsRow::class,
        FieldsSubRow::class,
        FieldsTag::class,
    ];

    private int $firstID = 0;

    private int $secondID = 0;

    private int $otherRowID = 0;

    private int $gammaTagID = 0;

    /**
     * @var array<int, int>
     */
    private array $rowIDs = [];

    protected function setUp(): void
    {
        parent::setUp();
        DBDatetime::set_mock_now('2000-01-01 00:00:00');
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', []);
        Config::modify()->set(OperationRegistry::class, 'operations', [
            ['name' => 'touch', 'classes' => [FieldsRecord::class], 'can' => 'canEdit', 'handler' => FieldsTouchHandler::class],
        ]);
        // Without the files resource the record's Files field is unsupported, which logs a warning
        $files = array_values(array_filter(
            Config::inst()->get(ResourceRegistry::class, 'served_classes'),
            fn (array $entry) => ($entry['class'] ?? null) === File::class
        ));
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ...$files,
            [
                'class' => FieldsRecord::class,
                'module' => 'admin',
                'name' => 'fields-records',
                'relations' => ['Rows' => ['editable_columns' => ['Title', 'Price']]],
            ],
            ['class' => FieldsRow::class, 'module' => 'admin', 'name' => 'fields-rows', 'list_fields' => ['Title', 'Price'], 'sort' => 'Sort'],
            ['class' => FieldsTag::class, 'module' => 'admin', 'name' => 'fields-tags'],
        ]);
        $first = FieldsRecord::create(['Title' => 'First record']);
        $first->write();
        $this->firstID = (int) $first->ID;
        for ($number = 1; $number <= 25; $number++) {
            $data = ['Title' => "Row $number", 'Sort' => $number, 'Price' => $number, 'ParentID' => $first->ID];
            $row = $number === 13 ? FieldsSubRow::create($data) : FieldsRow::create($data);
            $row->write();
            $this->rowIDs[$number] = (int) $row->ID;
        }
        $second = FieldsRecord::create(['Title' => 'Second record']);
        $second->write();
        $this->secondID = (int) $second->ID;
        $other = FieldsRow::create(['Title' => 'Other row', 'ParentID' => $second->ID]);
        $other->write();
        $this->otherRowID = (int) $other->ID;
        foreach (['Alpha tag', 'Beta tag', 'Gamma tag'] as $title) {
            $tag = FieldsTag::create(['Title' => $title]);
            $tag->write();
            if ($title === 'Gamma tag') {
                $this->gammaTagID = (int) $tag->ID;
            } else {
                $first->Tags()->add($tag);
            }
        }
        $this->actAs('administrator');
    }

    private function firstUrl(): string
    {
        return 'admin/api/admin/fields-records/' . $this->firstID;
    }

    private function write(string $method, string $url, string $schema, ?array $body, ?string $fixture): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, $url, $schema, $body, ['X-SecurityID' => 'jig-token'], fixture: $fixture);
    }

    private function read(string $url, string $schema, string $fixture, int $status = 200): array
    {
        $response = $this->apiRequest('GET', $url, $schema, fixture: $fixture);
        $this->assertSame($status, $response->getStatusCode());
        return $this->decode($response);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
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

    /**
     * @return array<int, string>
     */
    private function leafNames(array $answer): array
    {
        $leaves = array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => !array_key_exists('children', $field)
        );
        $names = array_column($leaves, 'name');
        sort($names);
        return $names;
    }

    private function relationOf(array $answer, string $name): array
    {
        $fields = array_values(array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => $field['name'] === $name && $field['component'] === 'RelationGrid'
        ));
        $this->assertCount(1, $fields);
        return $fields[0]['data']['relation'];
    }

    public function testFormSchemaFieldsRecordRelations(): void
    {
        $answer = $this->read($this->firstUrl() . '/schema', 'form-schema', 'fields-record-relations');
        $rows = $this->relationOf($answer, 'Rows');
        $this->assertSame('has_many', $rows['kind']);
        $this->assertSame('Sort', $rows['sort']);
        $this->assertFalse($rows['readOnly']);
        $this->assertSame([['name' => 'Title', 'input' => 'text'], ['name' => 'Price', 'input' => 'number']], $rows['editable']);
        $tags = $this->relationOf($answer, 'Tags');
        $this->assertSame('many_many', $tags['kind']);
        $this->assertSame([], $tags['editable']);
    }

    public function testFormSchemaFieldsRecordRelationsReadonly(): void
    {
        $this->actAs('viewer');
        $group = Group::get()->filter('Title', 'Jig viewer')->first();
        Permission::grant($group->ID, 'CMS_ACCESS_' . FieldsAdmin::class);
        Permission::reset();
        $answer = $this->read($this->firstUrl() . '/schema', 'form-schema', 'fields-record-relations-readonly');
        foreach (['Rows', 'Tags'] as $name) {
            $relation = $this->relationOf($answer, $name);
            $this->assertTrue($relation['readOnly']);
            $this->assertSame([], $relation['editable']);
        }
    }

    public function testPagedListFieldsRows(): void
    {
        $first = $this->read($this->firstUrl() . '/rows', 'paged-list', 'fields-rows');
        $this->assertSame(25, $first['total']);
        $this->assertCount(20, $first['items']);
        $this->assertSame(0, $first['offset']);
        $this->assertSame('Row 1', $first['items'][0]['Title']);
        $second = $this->read($this->firstUrl() . '/rows?offset=20', 'paged-list', 'fields-rows-page-2');
        $this->assertSame(25, $second['total']);
        $this->assertCount(5, $second['items']);
        $this->assertSame(20, $second['offset']);
        $this->assertSame('Row 21', $second['items'][0]['Title']);
    }

    public function testPagedListFieldsTags(): void
    {
        $tags = $this->read($this->firstUrl() . '/tags', 'paged-list', 'fields-record-tags');
        $this->assertSame(2, $tags['total']);
        $titles = array_column($tags['items'], 'Title');
        sort($titles);
        $this->assertSame(['Alpha tag', 'Beta tag'], $titles);
        $search = $this->read('admin/api/admin/fields-tags?q=Gamma', 'paged-list', 'fields-tags-search');
        $this->assertSame(1, $search['total']);
        $this->assertSame('Gamma tag', $search['items'][0]['Title']);
    }

    public function testTypeListAndNewSchemasFieldsRows(): void
    {
        $types = $this->read($this->firstUrl() . '/rows/types', 'type-list', 'fields-rows');
        $this->assertSame(2, $types['total']);
        $classNames = array_column($types['items'], 'className');
        sort($classNames);
        $this->assertSame([FieldsRow::class, FieldsSubRow::class], $classNames);
        $newUrl = 'admin/api/admin/fields-rows/new/schema?';
        $row = $this->read($newUrl . http_build_query(['context' => ['class' => FieldsRow::class]]), 'form-schema', 'fields-row-new');
        $this->assertContains('Title', $this->leafNames($row));
        $this->assertNotContains('Quantity', $this->leafNames($row));
        $sub = $this->read($newUrl . http_build_query(['context' => ['class' => FieldsSubRow::class]]), 'form-schema', 'fields-row-new-sub');
        $this->assertContains('Title', $this->leafNames($sub));
        $this->assertContains('Quantity', $this->leafNames($sub));
    }

    public function testRecordFieldsRowCreatedAndRead(): void
    {
        $response = $this->write('POST', $this->firstUrl() . '/rows', 'record', ['ClassName' => FieldsRow::class, 'Title' => 'Created row', 'Price' => 3.5], 'fields-row-created');
        $this->assertSame(201, $response->getStatusCode());
        $this->assertSame('Created row', $this->decode($response)['Title']);
        $this->assertSame(26, FieldsRecord::get()->byID($this->firstID)->Rows()->count());
        $rowUrl = 'admin/api/admin/fields-rows/' . $this->rowIDs[1];
        $this->assertSame('Row 1', $this->read($rowUrl, 'record', 'fields-row')['Title']);
        $answer = $this->read($rowUrl . '/schema', 'form-schema', 'fields-row-edit');
        $titles = array_values(array_filter($answer['state']['fields'], fn (array $entry) => $entry['name'] === 'Title'));
        $this->assertContains('Title', $this->leafNames($answer));
        $this->assertSame('Row 1', $titles[0]['value']);
    }

    public function testErrorDeleteOfAnotherParentsRow(): void
    {
        $response = $this->write('DELETE', $this->firstUrl() . '/rows/' . $this->otherRowID, 'error', null, 'fields-row-delete-not-found');
        $this->assertSame(404, $response->getStatusCode());
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('not_found', $errors[0]['code']);
        $this->assertNotNull(FieldsRow::get()->byID($this->otherRowID));
    }

    public function testRelationLinkAndBatch(): void
    {
        $response = $this->write('PUT', $this->firstUrl() . '/tags/' . $this->gammaTagID, 'record', null, null);
        $this->assertSame(204, $response->getStatusCode());
        $this->assertSame(3, FieldsRecord::get()->byID($this->firstID)->Tags()->count());
        $url = $this->firstUrl() . '/rows';
        $response = $this->write('PATCH', $url, 'relation-batch-result', ['items' => [
            ['ID' => $this->rowIDs[1], 'Title' => 'Row 1 changed'],
            ['ID' => $this->rowIDs[21], 'Price' => 99.5],
        ]], 'fields-rows-batch');
        $this->assertSame(200, $response->getStatusCode());
        $items = $this->decode($response)['items'];
        $this->assertCount(2, $items);
        $this->assertSame('Row 1 changed', $items[0]['Title']);
        $this->assertSame($this->rowIDs[21], $items[1]['ID']);
        $response = $this->write('PATCH', $url, 'error', ['items' => [
            ['ID' => $this->rowIDs[2], 'Title' => ''],
            ['ID' => $this->rowIDs[22], 'Title' => ''],
        ]], 'fields-rows-batch');
        $this->assertSame(422, $response->getStatusCode());
        $errors = $this->decode($response)['errors'];
        $this->assertCount(2, $errors);
        $this->assertSame(['validation_failed', 'validation_failed'], array_column($errors, 'code'));
        $this->assertSame(['Title', 'Title'], array_column($errors, 'field'));
        $this->assertSame([$this->rowIDs[2], $this->rowIDs[22]], array_column($errors, 'id'));
        $this->assertSame([0, 1], array_column($errors, 'index'));
        $this->assertSame('Row 2', FieldsRow::get()->byID($this->rowIDs[2])->Title);
    }

    public function testBatchOperationResultFieldsRecordsTouch(): void
    {
        $response = $this->write('POST', 'admin/api/admin/fields-records:touch', 'batch-operation-result', ['ids' => [$this->firstID, $this->secondID]], 'fields-records-touch');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $this->assertCount(2, $answer['items']);
        $this->assertEqualsCanonicalizing([$this->firstID, $this->secondID], array_column($answer['items'], 'ID'));
        $this->assertSame([], $answer['removed']);
        $this->assertSame([], $answer['errors']);
        $this->assertSame('First record', FieldsRecord::get()->byID($this->firstID)->Title);
        $this->assertSame('Second record', FieldsRecord::get()->byID($this->secondID)->Title);
    }

    public function testErrorFieldsRecordsExportInvalidSort(): void
    {
        $response = $this->write('POST', 'admin/api/admin/fields-records:export', 'error', ['sort' => 'Nope'], 'fields-records-export-invalid-sort');
        $this->assertSame(400, $response->getStatusCode());
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('invalid_sort', $errors[0]['code']);
    }
}
