<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\CMSMenu;
use SilverStripe\Admin\SecurityAdmin;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsAdmin;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsLayoutField;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsLayoutRecord;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsRecord;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsTag;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\Image;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Group;
use SilverStripe\Security\Permission;
use SilverStripe\Security\SecurityToken;

class ShellFixturesTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        FieldsRecord::class,
        FieldsTag::class,
        FieldsLayoutRecord::class,
    ];

    private int $firstID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(static::class);
        DBDatetime::set_mock_now('2000-01-01 00:00:00');
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', [SecurityAdmin::class, FieldsAdmin::class]);
        foreach (CMSMenu::get_menu_items() as $code => $item) {
            $controller = (string) $item->controller;
            if ($controller !== '' && !str_starts_with($controller, 'SilverStripe\\')) {
                CMSMenu::remove_menu_item($code);
            }
        }
        CMSMenu::add_controller(FieldsAdmin::class);
        $first = FieldsRecord::create([
            'Title' => 'First record',
            'Description' => 'The first record',
            'IsAvailable' => true,
            'Category' => 'Beta',
            'Stock' => 5,
            'ReleaseDate' => '2026-03-04',
            'OpensAt' => '09:30:15',
            'LastChecked' => '2026-03-04 10:20:30',
            'Delivery' => 'pickup',
            'PickupStore' => 'Jig store',
            'Warranty' => 'Two years',
            'Colour' => 'Blue',
            'Finish' => 'Gloss',
            'Email' => 'first@example.com',
            'Website' => 'https://example.com',
            'Cost' => 12.5,
            'ListPriceAmount' => 20,
            'ListPriceCurrency' => 'NZD',
            'Grade' => 'B',
            'Shipping' => 'Express',
            'Region' => 'south',
        ]);
        $image = Image::create(['Title' => 'Fields image']);
        $image->setFromLocalFile(dirname(__DIR__, 5) . '/silverstripe/asset-admin/tests/php/Forms/fixtures/testimage.png', 'fields-image.png');
        $image->write();
        $first->ImageID = $image->ID;
        $first->write();
        $this->firstID = (int) $first->ID;
        FieldsRecord::create([
            'Title' => 'Second record',
            'IsAvailable' => false,
            'Category' => 'Alpha',
            'Stock' => 0,
        ])->write();
        foreach (['Alpha tag', 'Beta tag'] as $title) {
            FieldsTag::create(['Title' => $title])->write();
        }
        $this->actAs('administrator');
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        CMSMenu::clear_menu();
        CMSMenu::populate_menu();
        parent::tearDown();
    }

    private function recordsUrl(): string
    {
        $address = ResourceRegistry::singleton()->findForClass(FieldsRecord::class)->getAddress();
        return 'admin/api/' . $address;
    }

    private function layoutUrl(): string
    {
        $address = ResourceRegistry::singleton()->findForClass(FieldsLayoutRecord::class)->getAddress();
        return 'admin/api/' . $address;
    }

    private function firstUrl(): string
    {
        return $this->recordsUrl() . '/' . $this->firstID;
    }

    private function write(
        string $method,
        string $url,
        string $schema,
        array $body,
        string $fixture,
        array $headers = []
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $headers = array_merge(['X-SecurityID' => 'jig-token'], $headers);
        return $this->apiRequest($method, $url, $schema, $body, $headers, fixture: $fixture);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    /**
     * @return array<int, array>
     */
    private function leafFields(array $answer): array
    {
        $leaves = [];
        $walk = function (array $fields) use (&$walk, &$leaves): void {
            foreach ($fields as $field) {
                if (array_key_exists('children', $field)) {
                    $walk($field['children']);
                } else {
                    $leaves[] = $field;
                }
            }
        };
        $walk($answer['schema']['fields']);
        return $leaves;
    }

    /**
     * @return array<int, array>
     */
    private function allFields(array $fields): array
    {
        $all = [];
        foreach ($fields as $field) {
            $all[] = $field;
            if (array_key_exists('children', $field)) {
                $all = array_merge($all, $this->allFields($field['children']));
            }
        }
        return $all;
    }

    /**
     * @return array<int, string>
     */
    private function leafNames(array $answer): array
    {
        $names = array_column($this->leafFields($answer), 'name');
        sort($names);
        return $names;
    }

    public function testApiRootShell(): void
    {
        $response = $this->apiRequest('GET', 'admin/api', 'api-root', fixture: 'shell');
        $this->assertSame(200, $response->getStatusCode());
        $modules = $this->decode($response)['modules'];
        $this->assertArrayHasKey('fields-records', $modules['admin']['resources']);
        $this->assertArrayHasKey('fields-layout-records', $modules['admin']['resources']);
        $registry = ResourceRegistry::singleton();
        $this->assertSame('admin/fields-records', $registry->findForClass(FieldsRecord::class)->getAddress());
        $this->assertSame('admin/fields-layout-records', $registry->findForClass(FieldsLayoutRecord::class)->getAddress());
        foreach ($modules as $module => $moduleData) {
            foreach (array_keys($moduleData['resources']) as $name) {
                $resource = $registry->findByAddress($module, $name);
                $this->assertNotNull($resource);
                if ($module === 'app') {
                    continue;
                }
                $this->assertStringStartsWith('SilverStripe\\', $resource->getClassName());
            }
        }
    }

    public function testMenuShell(): void
    {
        $response = $this->apiRequest('GET', 'admin/api/admin/menu', 'menu', fixture: 'shell');
        $this->assertSame(200, $response->getStatusCode());
        $items = $this->decode($response)['items'];
        $this->assertGreaterThanOrEqual(3, count($items));
        $fieldsCode = CMSMenu::get_menu_code(FieldsAdmin::class);
        $fieldsItems = array_values(array_filter($items, fn (array $item) => $item['code'] === $fieldsCode));
        $this->assertCount(1, $fieldsItems);
        $this->assertSame('model', $fieldsItems[0]['type']);
        $this->assertSame(Director::baseURL() . 'admin/fields-test/', $fieldsItems[0]['url']);
        $this->assertSame(['fields-records', 'fields-layout-records'], array_column($fieldsItems[0]['resources'], 'name'));
        $this->assertSame(['admin', 'admin'], array_column($fieldsItems[0]['resources'], 'module'));
        foreach ($fieldsItems[0]['resources'] as $resource) {
            $this->assertIsString($resource['title']);
            $this->assertNotSame('', $resource['title']);
        }
        $security = array_values(array_filter($items, fn (array $item) => $item['code'] === 'SilverStripe-Admin-SecurityAdmin'));
        $this->assertCount(1, $security);
        $this->assertSame('model', $security[0]['type']);
        foreach ($items as $item) {
            if (in_array($item['type'], ['model', 'placeholder'], true)) {
                $this->assertStringStartsWith('SilverStripe-', $item['code']);
            }
        }
    }

    public function testPagedListFieldsRecords(): void
    {
        $response = $this->apiRequest('GET', $this->recordsUrl(), 'paged-list', fixture: 'fields-records');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $this->assertSame(2, $answer['total']);
        $this->assertCount(2, $answer['items']);
        $titles = array_column($answer['items'], 'Title');
        sort($titles);
        $this->assertSame(['First record', 'Second record'], $titles);
    }

    public function testFormSchemaFieldsRecordEdit(): void
    {
        $response = $this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema', fixture: 'fields-record-edit');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $keys = array_keys($answer);
        sort($keys);
        $this->assertSame(['etag', 'meta', 'schema', 'state'], $keys);
        $this->assertNotSame('', $answer['etag']);
        $this->assertSame($response->getHeader('ETag'), $answer['etag']);
        $this->assertSame(['Category', 'Code', 'Colour', 'Cost', 'Description', 'Email', 'FeaturedTag', 'Files', 'Finish', 'Grade', 'ImageID', 'IsAvailable', 'KindsHeader', 'KindsNote', 'LastChecked', 'ListPrice', 'OpensAt', 'PickupStore', 'PostCode', 'Preview', 'Region', 'ReleaseDate', 'Shipping', 'Stock', 'Supplier', 'Title', 'Warranty', 'Website'], $this->leafNames($answer));
        $this->assertIsArray($answer['meta']['extensions']);
        $this->assertCount(1, $answer['meta']['slots']['form-top']);
        $this->assertMatchesRegularExpression('#client/dist/esm/slots/RecordStatus\.js(\?h=[0-9a-f]+)?$#', $answer['meta']['slots']['form-top'][0]);
        $entries = array_values(array_filter($answer['state']['fields'], fn (array $entry) => $entry['name'] === 'Title'));
        $this->assertSame('First record', $entries[0]['value']);
    }

    public function testFormSchemaFieldsRecordReadonly(): void
    {
        $this->actAs('viewer');
        $group = Group::get()->filter('Title', 'Jig viewer')->first();
        Permission::grant($group->ID, 'CMS_ACCESS_' . FieldsAdmin::class);
        Permission::reset();
        $response = $this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema', fixture: 'fields-record-readonly');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $this->assertSame(['Category', 'Code', 'Colour', 'Cost', 'Description', 'Email', 'FeaturedTag', 'Files', 'Finish', 'Grade', 'ImageID', 'IsAvailable', 'KindsHeader', 'KindsNote', 'LastChecked', 'ListPrice', 'OpensAt', 'PickupStore', 'PostCode', 'Preview', 'Region', 'ReleaseDate', 'Shipping', 'Stock', 'Supplier', 'Title', 'Warranty', 'Website'], $this->leafNames($answer));
        foreach ($this->leafFields($answer) as $field) {
            $this->assertTrue($field['readOnly']);
        }
    }

    public function testFormSchemaFieldsRecordNew(): void
    {
        $response = $this->apiRequest('GET', $this->recordsUrl() . '/new/schema', 'form-schema', fixture: 'fields-record-new');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $keys = array_keys($answer);
        sort($keys);
        $this->assertSame(['meta', 'schema', 'state'], $keys);
        $this->assertSame(Director::baseURL() . 'admin/api/admin/fields-records', $answer['schema']['action']);
        $this->assertSame(['Category', 'Code', 'Colour', 'Cost', 'Description', 'Email', 'FeaturedTag', 'Files', 'Finish', 'Grade', 'ImageID', 'IsAvailable', 'KindsHeader', 'KindsNote', 'LastChecked', 'ListPrice', 'OpensAt', 'PickupStore', 'PostCode', 'Preview', 'Region', 'ReleaseDate', 'Shipping', 'Stock', 'Supplier', 'Title', 'Warranty', 'Website'], $this->leafNames($answer));
    }

    public function testFormSchemaFieldsRecordServesTheImageAsAnUploadPickerWithTheFileSelected(): void
    {
        $response = $this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $imageID = (string) FieldsRecord::get()->byID($this->firstID)->ImageID;
        $this->assertNotEmpty($imageID);
        $this->assertSame('Fields image', Image::get()->byID($imageID)->Title);
        $kinds = array_values(array_filter(
            $this->allFields($answer['schema']['fields']),
            fn (array $field) => $field['id'] === 'Root_Kinds'
        ));
        $this->assertCount(1, $kinds);
        $images = array_values(array_filter(
            $this->allFields($kinds[0]['children']),
            fn (array $field) => ($field['name'] ?? null) === 'ImageID'
        ));
        $this->assertCount(1, $images);
        $this->assertSame('ApiUploadPicker', $images[0]['component']);
        $this->assertSame('upload', $images[0]['data']['picker']['kind']);
        $this->assertFalse($images[0]['data']['picker']['multiple']);
        $selected = $images[0]['data']['picker']['selected'];
        $this->assertCount(1, $selected);
        $this->assertSame($imageID, (string) $selected[0]['ID']);
        $this->assertSame('Fields image', $selected[0]['Title']);
        $entries = array_values(array_filter($answer['state']['fields'], fn (array $entry) => $entry['name'] === 'ImageID'));
        $this->assertSame($imageID, (string) $entries[0]['value']);
    }

    public function testFormSchemaFieldsRecordServesTheFilesAsAnUploadPickerOfManyFiles(): void
    {
        $response = $this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $kinds = array_values(array_filter(
            $this->allFields($answer['schema']['fields']),
            fn (array $field) => $field['id'] === 'Root_Kinds'
        ));
        $this->assertCount(1, $kinds);
        $files = array_values(array_filter(
            $this->allFields($kinds[0]['children']),
            fn (array $field) => ($field['name'] ?? null) === 'Files'
        ));
        $this->assertCount(1, $files);
        $this->assertSame('ApiUploadPicker', $files[0]['component']);
        $this->assertTrue($files[0]['data']['picker']['multiple']);
        $entries = array_values(array_filter($answer['state']['fields'], fn (array $entry) => $entry['name'] === 'Files'));
        $this->assertSame(array_column($files[0]['data']['picker']['selected'], 'ID'), $entries[0]['value']);
    }

    public function testFormSchemaFieldsRecordKindsTab(): void
    {
        $response = $this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $kinds = array_values(array_filter(
            $this->allFields($answer['schema']['fields']),
            fn (array $field) => $field['id'] === 'Root_Kinds'
        ));
        $this->assertCount(1, $kinds);
        $inside = $this->allFields($kinds[0]['children']);
        $components = array_column($inside, 'component');
        $this->assertContains('CompositeField', $components);
        $this->assertContains('FieldGroup', $components);
        $insideLeaves = array_column(array_filter($inside, fn (array $field) => !array_key_exists('children', $field)), 'name');
        $this->assertContains('Code', $insideLeaves);
        $this->assertContains('Supplier', $insideLeaves);
        $allLeaves = array_column($this->leafFields($answer), 'name');
        $this->assertCount(1, array_keys($allLeaves, 'Code', true));
        $this->assertCount(1, array_keys($allLeaves, 'Supplier', true));
        foreach ($inside as $field) {
            if (in_array($field['component'], ['CompositeField', 'FieldGroup'], true)) {
                $this->assertArrayNotHasKey('componentFile', $field);
            }
        }
    }

    public function testFormSchemaFieldsRecordKindsTabServesTheTextFamily(): void
    {
        $answer = $this->decode($this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema'));
        $kinds = array_values(array_filter(
            $this->allFields($answer['schema']['fields']),
            fn (array $field) => $field['id'] === 'Root_Kinds'
        ));
        $this->assertCount(1, $kinds);
        $inside = $this->allFields($kinds[0]['children']);
        $expected = [
            'Email' => ['class' => 'SilverStripe\\Forms\\EmailField', 'file' => 'EmailField', 'value' => 'first@example.com'],
            'Website' => ['class' => 'SilverStripe\\Forms\\UrlField', 'file' => 'UrlField', 'value' => 'https://example.com'],
            'Cost' => ['class' => 'SilverStripe\\Forms\\CurrencyField', 'file' => 'CurrencyField', 'value' => 12.5],
            'ListPrice' => [
                'class' => 'SilverStripe\\Forms\\MoneyField',
                'file' => 'MoneyField',
                'value' => ['Currency' => 'NZD', 'Amount' => 20],
            ],
        ];
        foreach ($expected as $name => $want) {
            $leaves = array_values(array_filter(
                $inside,
                fn (array $field) => $field['name'] === $name && !array_key_exists('children', $field)
            ));
            $this->assertCount(1, $leaves);
            $field = $leaves[0];
            $this->assertSame($want['class'], $field['fieldClass']);
            $this->assertMatchesRegularExpression(
                '#client/dist/esm/fields/' . $want['file'] . '\.js(\?h=[0-9a-f]+)?$#',
                $field['componentFile']
            );
            $entries = array_values(array_filter($answer['state']['fields'], fn (array $entry) => $entry['id'] === $field['id']));
            $this->assertCount(1, $entries);
            $this->assertEquals($want['value'], $entries[0]['value']);
            if ($name === 'Email' || $name === 'Website') {
                $this->assertSame('Text', $field['schemaType']);
            }
            if ($name === 'ListPrice') {
                $this->assertSame('Custom', $field['schemaType']);
            }
            if ($name === 'Cost') {
                $this->assertSame('$', $field['data']['currencySymbol']);
            }
        }
    }

    public function testFormSchemaFieldsRecordKindsTabServesTheDateFields(): void
    {
        $edit = [
            'ReleaseDate' => ['class' => 'SilverStripe\\Forms\\DateField', 'file' => 'DateField', 'type' => 'Date', 'value' => '2026-03-04'],
            'OpensAt' => ['class' => 'SilverStripe\\Forms\\TimeField', 'file' => 'TimeField', 'type' => 'Time', 'value' => '09:30:15'],
            'LastChecked' => ['class' => 'SilverStripe\\Forms\\DatetimeField', 'file' => 'DatetimeField', 'type' => 'Datetime', 'value' => '2026-03-04 10:20:30'],
        ];
        $readonly = $edit;
        $readonly['ReleaseDate']['class'] = 'SilverStripe\\Forms\\DateField_Disabled';
        $readonly['OpensAt']['class'] = 'SilverStripe\\Forms\\TimeField_Readonly';
        $answers = ['edit' => $this->decode($this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema'))];
        $this->actAs('viewer');
        $group = Group::get()->filter('Title', 'Jig viewer')->first();
        Permission::grant($group->ID, 'CMS_ACCESS_' . FieldsAdmin::class);
        Permission::reset();
        $answers['readonly'] = $this->decode($this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema'));
        foreach (['edit' => $edit, 'readonly' => $readonly] as $mode => $expected) {
            $answer = $answers[$mode];
            $kinds = array_values(array_filter(
                $this->allFields($answer['schema']['fields']),
                fn (array $field) => $field['id'] === 'Root_Kinds'
            ));
            $this->assertCount(1, $kinds);
            $inside = $this->allFields($kinds[0]['children']);
            foreach ($expected as $name => $want) {
                $leaves = array_values(array_filter(
                    $inside,
                    fn (array $field) => $field['name'] === $name && !array_key_exists('children', $field)
                ));
                $this->assertCount(1, $leaves);
                $field = $leaves[0];
                $this->assertSame($want['class'], $field['fieldClass']);
                $this->assertSame($want['type'], $field['schemaType']);
                $this->assertMatchesRegularExpression(
                    '#client/dist/esm/fields/' . $want['file'] . '\.js(\?h=[0-9a-f]+)?$#',
                    $field['componentFile']
                );
                $entries = array_values(array_filter($answer['state']['fields'], fn (array $entry) => $entry['id'] === $field['id']));
                $this->assertCount(1, $entries);
                $this->assertSame($want['value'], $entries[0]['value']);
                if ($mode === 'readonly') {
                    $this->assertTrue($field['readOnly']);
                    if ($name !== 'LastChecked') {
                        $this->assertTrue($field['disabled']);
                    }
                }
            }
        }
    }

    public function testFormSchemaFieldsRecordKindsTabServesTheOptionSetAndTheGroupedDropdown(): void
    {
        $answer = $this->decode($this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema'));
        $kinds = array_values(array_filter(
            $this->allFields($answer['schema']['fields']),
            fn (array $field) => $field['id'] === 'Root_Kinds'
        ));
        $this->assertCount(1, $kinds);
        $inside = $this->allFields($kinds[0]['children']);
        $expected = [
            'Shipping' => [
                'class' => 'SilverStripe\\Forms\\OptionsetField',
                'file' => 'OptionsetField',
                'value' => 'Express',
                'source' => [
                    ['value' => 'Standard', 'title' => 'Standard', 'disabled' => false],
                    ['value' => 'Express', 'title' => 'Express', 'disabled' => false],
                    ['value' => 'Collect', 'title' => 'Collect', 'disabled' => false],
                ],
            ],
            'Region' => [
                'class' => 'SilverStripe\\Forms\\GroupedDropdownField',
                'file' => 'GroupedDropdownField',
                'value' => 'south',
                'source' => [
                    ['value' => 'north', 'title' => 'North', 'disabled' => false, 'group' => 'Europe'],
                    ['value' => 'south', 'title' => 'South', 'disabled' => false, 'group' => 'Europe'],
                    ['value' => 'east', 'title' => 'East', 'disabled' => false, 'group' => 'Asia'],
                    ['value' => 'west', 'title' => 'West', 'disabled' => false, 'group' => 'Asia'],
                ],
            ],
        ];
        foreach ($expected as $name => $want) {
            $leaves = array_values(array_filter(
                $inside,
                fn (array $field) => $field['name'] === $name && !array_key_exists('children', $field)
            ));
            $this->assertCount(1, $leaves);
            $field = $leaves[0];
            $this->assertSame($want['class'], $field['fieldClass']);
            $this->assertSame('SingleSelect', $field['schemaType']);
            $this->assertMatchesRegularExpression(
                '#client/dist/esm/fields/' . $want['file'] . '\.js(\?h=[0-9a-f]+)?$#',
                $field['componentFile']
            );
            $entries = array_values(array_filter($answer['state']['fields'], fn (array $entry) => $entry['id'] === $field['id']));
            $this->assertCount(1, $entries);
            $this->assertSame($want['value'], $entries[0]['value']);
            $this->assertSame($want['source'], $entries[0]['source']);
        }
    }

    public function testFormSchemaFieldsRecordKindsTabServesTheHeaderLabelAndHtmlReadonlyFields(): void
    {
        $answer = $this->decode($this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema'));
        $kinds = array_values(array_filter(
            $this->allFields($answer['schema']['fields']),
            fn (array $field) => $field['id'] === 'Root_Kinds'
        ));
        $this->assertCount(1, $kinds);
        $inside = $this->allFields($kinds[0]['children']);
        $expected = [
            'KindsHeader' => ['class' => 'SilverStripe\\Forms\\HeaderField', 'component' => 'HeaderField'],
            'KindsNote' => ['class' => 'SilverStripe\\Forms\\LabelField', 'component' => 'LabelField'],
            'Preview' => ['class' => 'SilverStripe\\Forms\\HTMLReadonlyField', 'component' => 'HtmlReadonlyField'],
        ];
        foreach ($expected as $name => $want) {
            $leaves = array_values(array_filter(
                $inside,
                fn (array $field) => $field['name'] === $name && !array_key_exists('children', $field)
            ));
            $this->assertCount(1, $leaves);
            $field = $leaves[0];
            $this->assertSame($want['class'], $field['fieldClass']);
            $this->assertSame($want['component'], $field['component']);
            $this->assertMatchesRegularExpression(
                '#client/dist/esm/fields/' . $want['component'] . '\.js(\?h=[0-9a-f]+)?$#',
                $field['componentFile']
            );
            $this->assertSame('Structural', $field['schemaType']);
            if ($name === 'KindsHeader') {
                $this->assertSame(3, $field['data']['headingLevel']);
            }
            if ($name === 'Preview') {
                $entries = array_values(array_filter($answer['state']['fields'], fn (array $entry) => $entry['id'] === $field['id']));
                $this->assertCount(1, $entries);
                $this->assertSame(['html' => '<p>Ships <strong>fast</strong></p>'], $entries[0]['value']);
            }
        }
    }

    /**
     * @return string[]
     */
    private function leafNamesOf(array $field): array
    {
        return array_column(array_filter(
            $this->allFields($field['children'] ?? []),
            fn (array $inner) => !array_key_exists('children', $inner)
        ), 'name');
    }

    public function testServedSchemaGivesTheToggleAndTheSelectionGroupTheirData(): void
    {
        $response = $this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $all = $this->allFields($answer['schema']['fields']);
        $groups = array_values(array_filter($all, fn (array $field) => $field['name'] === 'Delivery'));
        $this->assertCount(1, $groups);
        $group = $groups[0];
        $this->assertNotContains($group['schemaType'], ['Structural', 'StructuralCustom']);
        $this->assertSame('Delivery', $group['title']);
        $this->assertSame(
            [['value' => 'post', 'title' => 'By post'], ['value' => 'pickup', 'title' => 'Pick up']],
            $group['data']['items']
        );
        $this->assertCount(2, $group['children']);
        $this->assertSame(['PostCode'], $this->leafNamesOf($group['children'][0]));
        $this->assertSame(['PickupStore'], $this->leafNamesOf($group['children'][1]));
        $entries = array_values(array_filter($answer['state']['fields'], fn (array $entry) => $entry['id'] === $group['id']));
        $this->assertCount(1, $entries);
        $this->assertSame('Delivery', $entries[0]['name']);
        $this->assertSame('pickup', $entries[0]['value']);
        $toggles = array_values(array_filter($all, fn (array $field) => $field['name'] === 'MoreDetails'));
        $this->assertCount(1, $toggles);
        $this->assertTrue($toggles[0]['data']['startClosed']);
        $this->assertSame(3, $toggles[0]['data']['headingLevel']);
        $this->assertSame('More details', $toggles[0]['title']);
        $this->assertSame(['Warranty'], $this->leafNamesOf($toggles[0]));
        $kinds = array_values(array_filter($all, fn (array $field) => $field['id'] === 'Root_Kinds'));
        $this->assertCount(1, $kinds);
        $inside = array_column($this->allFields($kinds[0]['children']), 'name');
        $this->assertContains('Delivery', $inside);
        $this->assertContains('MoreDetails', $inside);
    }

    public function testSelectionGroupStateValueFollowsTheRecord(): void
    {
        $record = FieldsRecord::get()->byID($this->firstID);
        $record->Delivery = 'post';
        $record->write();
        $recordAnswer = $this->decode($this->apiRequest('GET', $this->firstUrl(), 'record'));
        $this->assertSame('post', $recordAnswer['Delivery']);
        $schemaAnswer = $this->decode($this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema'));
        $groups = array_values(array_filter(
            $this->allFields($schemaAnswer['schema']['fields']),
            fn (array $field) => $field['name'] === 'Delivery'
        ));
        $this->assertCount(1, $groups);
        $entries = array_values(array_filter(
            $schemaAnswer['state']['fields'],
            fn (array $entry) => $entry['id'] === $groups[0]['id']
        ));
        $this->assertCount(1, $entries);
        $this->assertSame('post', $entries[0]['value']);
        $this->assertSame($recordAnswer['Delivery'], $entries[0]['value']);
    }

    public function testServedSchemaGivesTheDependentCompositeItsChildrenAndTheirValues(): void
    {
        $response = $this->apiRequest('GET', $this->firstUrl() . '/schema', 'form-schema');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $all = $this->allFields($answer['schema']['fields']);
        $appearance = array_values(array_filter($all, fn (array $field) => $field['name'] === 'Appearance'));
        $this->assertCount(1, $appearance);
        $field = $appearance[0];
        $kinds = array_values(array_filter($all, fn (array $inner) => $inner['id'] === 'Root_Kinds'));
        $this->assertCount(1, $kinds);
        $this->assertContains('Appearance', array_column($this->allFields($kinds[0]['children']), 'name'));
        $this->assertSame('DependentCompositeField', $field['component']);
        $this->assertContains($field['schemaType'], ['Structural', 'StructuralCustom']);
        $this->assertArrayNotHasKey('componentFile', $field);
        $this->assertSame('Appearance', $field['data']['legend']);
        $this->assertArrayNotHasKey('updateChildrenURL', $field['data']);
        $this->assertSame(['Colour', 'Finish'], array_column($field['children'], 'name'));
        $values = [];
        foreach ($field['children'] as $child) {
            $this->assertArrayNotHasKey('children', $child);
            $this->assertMatchesRegularExpression('#client/dist/esm/fields/TextField\.js(\?h=[0-9a-f]+)?$#', $child['componentFile']);
            $entries = array_values(array_filter($answer['state']['fields'], fn (array $entry) => $entry['id'] === $child['id']));
            $this->assertCount(1, $entries);
            $values[$child['name']] = $entries[0]['value'];
        }
        $this->assertSame(['Colour' => 'Blue', 'Finish' => 'Gloss'], $values);
    }

    public function testPatchWritesBothManagedChildrenOfTheDependentComposite(): void
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $response = $this->apiRequest('PATCH', $this->firstUrl(), 'record', ['Colour' => 'Red', 'Finish' => 'Matte'], ['X-SecurityID' => 'jig-token']);
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $this->assertSame('Red', $answer['Colour']);
        $this->assertSame('Matte', $answer['Finish']);
        $stored = FieldsRecord::get()->byID($this->firstID);
        $this->assertSame('Red', $stored->Colour);
        $this->assertSame('Matte', $stored->Finish);
        $read = $this->decode($this->apiRequest('GET', $this->firstUrl(), 'record'));
        $this->assertSame('Red', $read['Colour']);
        $this->assertSame('Matte', $read['Finish']);
    }

    public function testFormSchemaFieldsRecordLayout(): void
    {
        Config::modify()->merge(ComponentRegistry::class, 'declared_slots', [FieldsLayoutField::class => ['toolbar']]);
        Config::modify()->set(ComponentRegistry::class, FieldsLayoutField::class, [
            'component' => 'silverstripe/admin:tests/php/Contract/ShellFixturesTest/fields-layout-entry.js',
            'slots' => [
                'toolbar' => [
                    'fields-layout-toolbar' => 'silverstripe/admin:tests/php/Contract/ShellFixturesTest/fields-layout-toolbar.js',
                ],
            ],
        ]);
        $layout = FieldsLayoutRecord::create();
        $layout->write();
        $url = $this->layoutUrl() . '/' . $layout->ID . '/schema';
        $response = $this->apiRequest('GET', $url, 'form-schema', fixture: 'fields-record-layout');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $layoutFields = array_values(array_filter(
            $this->allFields($answer['schema']['fields']),
            fn (array $field) => array_key_exists('layout', $field['data'] ?? [])
        ));
        $this->assertCount(1, $layoutFields);
        $this->assertSame('Structural', $layoutFields[0]['schemaType']);
        $this->assertIsArray($layoutFields[0]['data']['layout']);
        $this->assertNotEmpty($layoutFields[0]['data']['layout']);
        $this->assertMatchesRegularExpression(
            '#/_resources/vendor/silverstripe/admin/tests/php/Contract/ShellFixturesTest/fields-layout-entry\.js(\?h=[0-9a-f]+)?$#',
            $layoutFields[0]['componentFile']
        );
        $this->assertEqualsCanonicalizing(['layout', 'slots'], array_keys($layoutFields[0]['data']));
        $this->assertSame(['toolbar'], array_keys($layoutFields[0]['data']['slots']));
        $this->assertCount(1, $layoutFields[0]['data']['slots']['toolbar']);
        $this->assertMatchesRegularExpression(
            '#/_resources/vendor/silverstripe/admin/tests/php/Contract/ShellFixturesTest/fields-layout-toolbar\.js(\?h=[0-9a-f]+)?$#',
            $layoutFields[0]['data']['slots']['toolbar'][0]
        );
    }

    public function testRecordFieldsRecord(): void
    {
        $response = $this->apiRequest('GET', $this->firstUrl(), 'record', fixture: 'fields-record');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $this->assertSame('First record', $answer['Title']);
        $this->assertSame('The first record', $answer['Description']);
        $this->assertTrue($answer['IsAvailable']);
        $this->assertSame('Beta', $answer['Category']);
        $this->assertSame(5, $answer['Stock']);
        $this->assertSame($response->getHeader('ETag'), $answer['meta']['etag']);
    }

    public function testRecordFieldsRecordPatched(): void
    {
        $response = $this->write('PATCH', $this->firstUrl(), 'record', ['Title' => 'First record changed'], 'fields-record-patched');
        $this->assertSame(200, $response->getStatusCode());
        $answer = $this->decode($response);
        $this->assertSame('First record changed', $answer['Title']);
        $this->assertSame('Beta', $answer['Category']);
        $this->assertSame(5, $answer['Stock']);
        $this->assertSame('First record changed', FieldsRecord::get()->byID($this->firstID)->Title);
    }

    public function testRecordFieldsRecordCreated(): void
    {
        $response = $this->write('POST', $this->recordsUrl(), 'record', ['Title' => 'Created record'], 'fields-record-created');
        $this->assertSame(201, $response->getStatusCode());
        $answer = $this->decode($response);
        $this->assertSame('Created record', $answer['Title']);
        $this->assertSame('Alpha', $answer['Category']);
        $this->assertFalse($answer['IsAvailable']);
        $this->assertSame(0, $answer['Stock']);
        $this->assertStringEndsWith('admin/api/admin/fields-records/' . $answer['ID'], $response->getHeader('Location'));
        $this->assertSame(3, FieldsRecord::get()->count());
    }

    public function testErrorValidation(): void
    {
        $response = $this->write('POST', $this->recordsUrl(), 'error', ['Title' => ''], 'validation');
        $this->assertSame(422, $response->getStatusCode());
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('validation_failed', $errors[0]['code']);
        $this->assertSame('Title', $errors[0]['field']);
        $this->assertIsString($errors[0]['value']);
        $this->assertNotSame('', $errors[0]['value']);
        $this->assertSame(2, FieldsRecord::get()->count());
    }

    public function testErrorEditConflict(): void
    {
        Config::modify()->set(ApiController::class, 'require_if_match', true);
        $stale = $this->apiRequest('GET', $this->firstUrl(), 'record')->getHeader('ETag');
        $record = FieldsRecord::get()->byID($this->firstID);
        $record->Title = 'Changed outside';
        $record->write();
        $response = $this->write('PATCH', $this->firstUrl(), 'error', ['Title' => 'Mine'], 'edit-conflict', ['If-Match' => $stale]);
        $this->assertSame(412, $response->getStatusCode());
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('edit_conflict', $errors[0]['code']);
        $this->assertArrayNotHasKey('field', $errors[0]);
        $this->assertSame('Changed outside', FieldsRecord::get()->byID($this->firstID)->Title);
    }

    public function testErrorSudoRequired(): void
    {
        Config::modify()->set(FieldsRecord::class, 'require_sudo_mode', true);
        $response = $this->write('PATCH', $this->firstUrl(), 'error', ['Title' => 'Mine'], 'sudo-required');
        $this->assertSame(403, $response->getStatusCode());
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('sudo_required', $errors[0]['code']);
        $this->assertArrayNotHasKey('field', $errors[0]);
        $this->assertSame('First record', FieldsRecord::get()->byID($this->firstID)->Title);
    }
}
