<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use Page;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DataObject;

class JsExtensionsTest extends ApiTestCase
{
    private const HASH = '\?h=[0-9a-f]{12}$';

    private const APP = '#/_resources/app/client/dist/PageActionsExtension\.js' . JsExtensionsTest::HASH . '#';

    private const TEXT = '#/_resources/vendor/silverstripe/admin/client/dist/esm/fields/TextField\.js' . JsExtensionsTest::HASH . '#';

    private const TEXTAREA = '#/_resources/vendor/silverstripe/admin/client/dist/esm/fields/TextareaField\.js' . JsExtensionsTest::HASH . '#';

    private const CHECKBOX = '#/_resources/vendor/silverstripe/admin/client/dist/esm/fields/CheckboxField\.js' . JsExtensionsTest::HASH . '#';

    protected $autoFollowRedirection = false;

    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = Page::create([
            'Title' => 'Extensions Test Page',
            'URLSegment' => 'extensions-test-page',
        ]);
        $page->write();
        $this->pageID = $page->ID;
    }

    public function testPageRecordCarriesExtensionUrl(): void
    {
        $this->actAs('editor');
        $extensions = $this->pageExtensions();
        $this->assertCount(1, $extensions);
        $this->assertMatchesRegularExpression(JsExtensionsTest::APP, $extensions[0]);
    }

    public function testSiteConfigRecordHasEmptyExtensions(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('siteconfig/site-config');
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertArrayHasKey('extensions', $body['meta']);
        $this->assertSame([], $body['meta']['extensions']);
    }

    public function testDataObjectEntryComesBeforeSiteTreeEntry(): void
    {
        Config::modify()->set(ComponentRegistry::class, DataObject::class, [
            'extensions' => ['poc-data-object' => 'silverstripe/admin:client/dist/esm/fields/TextField.js'],
        ]);
        $this->actAs('editor');
        $extensions = $this->pageExtensions();
        $this->assertCount(2, $extensions);
        $this->assertMatchesRegularExpression(JsExtensionsTest::TEXT, $extensions[0]);
        $this->assertMatchesRegularExpression(JsExtensionsTest::APP, $extensions[1]);
    }

    public function testSiteTreeEntrySetToNullOnPageIsAbsent(): void
    {
        Config::modify()->set(ComponentRegistry::class, 'Page', ['extensions' => ['app-page-actions' => null]]);
        $this->actAs('editor');
        $this->assertSame([], $this->pageExtensions());
    }

    public function testSubclassKeepsFirstPositionAndTakesItsFile(): void
    {
        Config::modify()->set(ComponentRegistry::class, DataObject::class, [
            'extensions' => [
                'poc-a' => 'silverstripe/admin:client/dist/esm/fields/TextField.js',
                'poc-b' => 'silverstripe/admin:client/dist/esm/fields/TextareaField.js',
            ],
        ]);
        Config::modify()->merge(ComponentRegistry::class, SiteTree::class, [
            'extensions' => ['poc-a' => 'silverstripe/admin:client/dist/esm/fields/CheckboxField.js'],
        ]);
        $extensions = ComponentRegistry::create()->resolveExtensions(Page::class);
        $this->assertTrue(array_is_list($extensions));
        $this->assertCount(3, $extensions);
        $this->assertMatchesRegularExpression(JsExtensionsTest::CHECKBOX, $extensions[0]);
        $this->assertMatchesRegularExpression(JsExtensionsTest::TEXTAREA, $extensions[1]);
        $this->assertMatchesRegularExpression(JsExtensionsTest::APP, $extensions[2]);
    }

    public function testMissingExtensionFileThrows(): void
    {
        Config::modify()->merge(ComponentRegistry::class, SiteTree::class, [
            'extensions' => ['poc-missing' => 'app/client/dist/DoesNotExist.js'],
        ]);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessageMatches('#app/client/dist/DoesNotExist\.js#');
        ComponentRegistry::create()->resolveExtensions(Page::class);
    }

    private function pageExtensions(): array
    {
        $response = $this->apiGet("cms/pages/{$this->pageID}");
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertIsArray($body['meta']['extensions'] ?? null);
        return $body['meta']['extensions'];
    }
}
