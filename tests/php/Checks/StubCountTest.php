<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Assets\Dev\TestAssetStore;

class StubCountTest extends ApiTestCase
{
    protected $usesDatabase = true;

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
        $cap = json_decode(file_get_contents(StubCountTest::CAP_FILE), true, flags: JSON_THROW_ON_ERROR)['cap'];
        $this->excludeTestOnlySubclasses();
        $this->actAs('administrator');
        $formUrls = StubCount::createFormUrls();
        $stubs = [];
        $menu = $this->apiGet('/admin/api/admin/menu', 'menu');
        $this->assertStatus(200, $menu);
        foreach (json_decode((string) $menu->getBody(), true)['items'] as $item) {
            if ($item['type'] === 'placeholder' && !array_key_exists('componentFile', $item)) {
                $stubs[] = 'menu ' . $item['code'];
            }
        }
        foreach ($formUrls as $address => $urls) {
            $fields = [];
            foreach ($urls as $url) {
                $response = $this->apiGet($url, 'form-schema');
                $this->assertStatus(200, $response, $url);
                $formFields = json_decode((string) $response->getBody(), true)['schema']['fields'] ?? [];
                $this->assertNotEmpty(StubCount::findLeaves($formFields));
                array_push($fields, ...$formFields);
            }
            foreach (StubCount::findStubs($fields) as $name) {
                $stubs[] = $address . ' ' . $name;
            }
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
}
