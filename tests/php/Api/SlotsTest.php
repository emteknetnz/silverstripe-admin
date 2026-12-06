<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use Page;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Core\Config\Config;
use SilverStripe\SiteConfig\SiteConfig;

class SlotsTest extends ApiTestCase
{
    private const HASH = '\?h=[0-9a-f]{12}$';

    private const STATUS = '#/_resources/vendor/silverstripe/admin/client/dist/esm/slots/RecordStatus\.js' . SlotsTest::HASH . '#';

    private const PREVIEW = '#/_resources/app/client/dist/PreviewButton\.js' . SlotsTest::HASH . '#';

    private const BROKEN = '#/_resources/app/client/dist/BrokenSlot\.js' . SlotsTest::HASH . '#';

    private const TEXT = '#/_resources/vendor/silverstripe/admin/client/dist/esm/fields/TextField\.js' . SlotsTest::HASH . '#';

    protected $autoFollowRedirection = false;

    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = Page::create([
            'Title' => 'Slots Test Page',
            'URLSegment' => 'slots-test-page',
        ]);
        $page->write();
        $this->pageID = $page->ID;
    }

    public function testPageRecordCarriesCoreAndModuleSlots(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}");
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertIsArray($body['meta']['slots'] ?? null);
        $slots = $body['meta']['slots'];
        $this->assertCount(1, $slots['form-top']);
        $this->assertMatchesRegularExpression(SlotsTest::STATUS, $slots['form-top'][0]);
        $this->assertCount(2, $slots['actions']);
        $this->assertMatchesRegularExpression(SlotsTest::PREVIEW, $slots['actions'][0]);
        $this->assertMatchesRegularExpression(SlotsTest::BROKEN, $slots['actions'][1]);
        $this->assertSame([], $slots['form-bottom']);
    }

    public function testSiteConfigNullRemovesCoreStatusSlot(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('siteconfig/site-config');
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertArrayHasKey('slots', $body['meta']);
        $this->assertArrayHasKey('form-top', $body['meta']['slots']);
        $this->assertSame([], $body['meta']['slots']['form-top']);
    }

    public function testMissingSlotFileThrows(): void
    {
        Config::modify()->merge(ComponentRegistry::class, SiteTree::class, [
            'slots' => ['actions' => ['poc-missing' => 'app/client/dist/DoesNotExist.js']],
        ]);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessageMatches('#app/client/dist/DoesNotExist\.js#');
        ComponentRegistry::create()->resolveSlots(Page::class);
    }

    public function testUndeclaredSlotNameThrows(): void
    {
        Config::modify()->merge(ComponentRegistry::class, SiteTree::class, [
            'slots' => ['poc-undeclared' => ['poc-a' => 'silverstripe/admin:client/dist/esm/fields/TextField.js']],
        ]);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessageMatches('#poc-undeclared#');
        ComponentRegistry::create()->resolveSlots(Page::class);
    }

    public function testSlotDeclaredOnSubclassIsNotAKeyForUnrelatedClass(): void
    {
        Config::modify()->merge(ComponentRegistry::class, 'declared_slots', [
            SiteTree::class => ['poc-page-slot'],
        ]);
        Config::modify()->merge(ComponentRegistry::class, SiteTree::class, [
            'slots' => ['poc-page-slot' => ['poc-a' => 'silverstripe/admin:client/dist/esm/fields/TextField.js']],
        ]);
        $registry = ComponentRegistry::create();
        $page = $registry->resolveSlots(Page::class);
        $config = $registry->resolveSlots(SiteConfig::class);
        $this->assertCount(1, $page['poc-page-slot']);
        $this->assertMatchesRegularExpression(SlotsTest::TEXT, $page['poc-page-slot'][0]);
        $this->assertArrayHasKey('form-top', $page);
        $this->assertArrayHasKey('form-bottom', $page);
        $this->assertArrayHasKey('actions', $page);
        $this->assertArrayNotHasKey('poc-page-slot', $config);
    }
}
