<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Api\Fields\UnsupportedField;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\Folder;

class StubCountTest extends ApiTestCase
{
    protected $usesDatabase = true;

    private const SAMPLES_FILE = __DIR__ . '/../../../../../../jig/route-samples.json';

    private const SUPPORT_FILE = __DIR__ . '/../../../client/src/containers/AdminShell/grid/record-editor-support.json';

    private const RELATION_SUPPORT_FILE = __DIR__ . '/../../../client/src/containers/AdminShell/grid/relation-editor-support.json';

    private const CAP_FILE = __DIR__ . '/../../../../../../jig/stub-cap.json';

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(StubCountTest::class);
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    public function testTheStubCountEqualsTheCap(): void
    {
        $samples = json_decode(file_get_contents(StubCountTest::SAMPLES_FILE), true, flags: JSON_THROW_ON_ERROR);
        $cap = json_decode(file_get_contents(StubCountTest::CAP_FILE), true, flags: JSON_THROW_ON_ERROR)['cap'];
        $this->excludeTestOnlySubclasses();
        $this->actAs('administrator');
        foreach (ApiRoutes::createSampleRecords() as $key => $record) {
            $record->ID = (int) $samples[$key];
            $record->write(false, true);
            if ($record instanceof Folder) {
                $record->publishSingle();
            }
        }
        $stubs = [];
        $menu = $this->apiGet('/admin/api/admin/menu', 'menu');
        $this->assertStatus(200, $menu);
        foreach (json_decode((string) $menu->getBody(), true)['items'] as $item) {
            if ($item['type'] === 'placeholder' && !array_key_exists('componentFile', $item)) {
                $stubs[] = 'menu ' . $item['code'];
            }
        }
        $unsupported = ComponentRegistry::singleton()->resolveClass(UnsupportedField::class);
        foreach (ResourceRegistry::singleton()->getServedClasses() as $address => $entry) {
            if ($entry->isSingleton()) {
                $url = "/admin/api/$address/schema";
            } else {
                $key = "{id}@$address";
                $this->assertArrayHasKey($key, $samples);
                $url = "/admin/api/$address/{$samples[$key]}/schema";
            }
            $response = $this->apiGet($url, 'form-schema');
            $this->assertStatus(200, $response, $url);
            $fields = json_decode((string) $response->getBody(), true)['schema']['fields'] ?? [];
            $leaves = 0;
            $found = $this->collectStubs($address, $fields, $unsupported, $leaves);
            $this->assertGreaterThan(0, $leaves, "The schema of $address holds no field that is not a container");
            array_push($stubs, ...$found);
        }
        $support = json_decode(file_get_contents(StubCountTest::SUPPORT_FILE), true, flags: JSON_THROW_ON_ERROR);
        $placeholders = array_keys($support, 'placeholder', true);
        $this->assertNotEmpty($placeholders);
        foreach ($placeholders as $name) {
            $stubs[] = 'grid ' . $name;
        }
        $relationSupport = json_decode(
            file_get_contents(StubCountTest::RELATION_SUPPORT_FILE),
            true,
            flags: JSON_THROW_ON_ERROR
        );
        $relationPlaceholders = array_keys($relationSupport, 'placeholder', true);
        $this->assertNotEmpty($relationPlaceholders);
        foreach ($relationPlaceholders as $name) {
            $stubs[] = 'relation-grid ' . $name;
        }
        sort($stubs);
        $this->assertSame($cap, count($stubs));
    }

    /**
     * @return string[] The stubs of the fields, and in $leaves the number of fields that are not containers
     */
    private function collectStubs(string $address, array $fields, ?string $unsupported, ?int &$leaves = null): array
    {
        $leaves ??= 0;
        $stubs = [];
        foreach ($fields as $field) {
            if (!empty($field['children'])) {
                $stubs = array_merge($stubs, $this->collectStubs($address, $field['children'], $unsupported, $leaves));
                continue;
            }
            $leaves++;
            if (!array_key_exists('componentFile', $field) || $field['componentFile'] === $unsupported) {
                $stubs[] = $address . ' ' . $field['name'];
            }
        }
        return $stubs;
    }
}
