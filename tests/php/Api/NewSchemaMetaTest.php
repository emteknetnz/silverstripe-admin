<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Core\Config\Config;
use SilverStripe\UserForms\Model\Recipient\EmailRecipient;

class NewSchemaMetaTest extends ApiTestCase
{
    private const HASH = '\?h=[0-9a-f]{12}$';

    private const STATUS = '#/_resources/vendor/silverstripe/admin/client/dist/esm/slots/RecordStatus\.js' . NewSchemaMetaTest::HASH . '#';

    private const PAGE_ACTIONS = '#/_resources/app/client/dist/PageActionsExtension\.js' . NewSchemaMetaTest::HASH . '#';

    private const PREVIEW = '#/_resources/app/client/dist/PreviewButton\.js' . NewSchemaMetaTest::HASH . '#';

    private const BROKEN = '#/_resources/app/client/dist/BrokenSlot\.js' . NewSchemaMetaTest::HASH . '#';

    private const TEXT = '#/_resources/vendor/silverstripe/admin/client/dist/esm/fields/TextField\.js' . NewSchemaMetaTest::HASH . '#';

    private const TEXTAREA = '#/_resources/vendor/silverstripe/admin/client/dist/esm/fields/TextareaField\.js' . NewSchemaMetaTest::HASH . '#';

    protected $autoFollowRedirection = false;

    public function testPageNewSchemaCarriesMetaOfPage(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('cms/pages/new/schema', ['context' => ['class' => Page::class]]);
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertArrayHasKey('schema', $body);
        $this->assertArrayHasKey('state', $body);
        $this->assertArrayHasKey('etag', $body);
        $this->assertArrayHasKey('meta', $body);
        $meta = $body['meta'];
        $this->assertCount(1, $meta['extensions']);
        $this->assertMatchesRegularExpression(NewSchemaMetaTest::PAGE_ACTIONS, $meta['extensions'][0]);
        $this->assertCount(1, $meta['slots']['form-top']);
        $this->assertMatchesRegularExpression(NewSchemaMetaTest::STATUS, $meta['slots']['form-top'][0]);
        $this->assertCount(2, $meta['slots']['actions']);
        $this->assertMatchesRegularExpression(NewSchemaMetaTest::PREVIEW, $meta['slots']['actions'][0]);
        $this->assertMatchesRegularExpression(NewSchemaMetaTest::BROKEN, $meta['slots']['actions'][1]);
        $this->assertSame([], $meta['slots']['form-bottom']);
    }

    public function testEmailRecipientNewSchemaCarriesMetaOfRecipient(): void
    {
        Config::modify()->merge(ComponentRegistry::class, EmailRecipient::class, [
            'extensions' => ['poc-recipient-ext' => 'silverstripe/admin:client/dist/esm/fields/TextField.js'],
            'slots' => ['form-bottom' => ['poc-recipient-bottom' => 'silverstripe/admin:client/dist/esm/fields/TextareaField.js']],
        ]);
        $this->actAs('admin');
        $response = $this->apiGet('userforms/email-recipients/new/schema', ['context' => ['class' => EmailRecipient::class]]);
        $this->assertSame(200, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertArrayHasKey('meta', $body);
        $meta = $body['meta'];
        $this->assertCount(1, $meta['extensions']);
        $this->assertMatchesRegularExpression(NewSchemaMetaTest::TEXT, $meta['extensions'][0]);
        $this->assertCount(1, $meta['slots']['form-top']);
        $this->assertMatchesRegularExpression(NewSchemaMetaTest::STATUS, $meta['slots']['form-top'][0]);
        $this->assertCount(1, $meta['slots']['form-bottom']);
        $this->assertMatchesRegularExpression(NewSchemaMetaTest::TEXTAREA, $meta['slots']['form-bottom'][0]);
        $this->assertSame([], $meta['slots']['actions']);
        $this->assertStringNotContainsString('PageActionsExtension', json_encode($meta));
    }
}
