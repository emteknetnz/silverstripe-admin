<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\CMSMenu;
use SilverStripe\Admin\SecurityAdmin;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsAdmin;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsLayoutRecord;
use SilverStripe\Admin\Tests\Contract\ShellFixturesTest\FieldsRecord;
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
        FieldsLayoutRecord::class,
    ];

    private int $firstID = 0;

    protected function setUp(): void
    {
        parent::setUp();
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
        ]);
        $first->write();
        $this->firstID = (int) $first->ID;
        FieldsRecord::create([
            'Title' => 'Second record',
            'IsAvailable' => false,
            'Category' => 'Alpha',
            'Stock' => 0,
        ])->write();
        $this->actAs('administrator');
    }

    protected function tearDown(): void
    {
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
        $this->assertSame(['Category', 'Description', 'IsAvailable', 'Stock', 'Title'], $this->leafNames($answer));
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
        $this->assertSame(['Category', 'Description', 'IsAvailable', 'Stock', 'Title'], $this->leafNames($answer));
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
        $this->assertSame(['Category', 'Description', 'IsAvailable', 'Stock', 'Title'], $this->leafNames($answer));
    }

    public function testFormSchemaFieldsRecordLayout(): void
    {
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
