<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Control\HTTPResponse;

class SchemaWriteChoiceBooleanTest extends ApiTestCase
{
    public function testBooleanForChoiceFieldIsAccepted(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch('siteconfig/site-config', ['MFARequired' => false]);
        $this->assertSame(200, $response->getStatusCode());
        $body = $this->decode($this->apiGet('siteconfig/site-config'));
        $this->assertSame(false, $body['MFARequired'] ?? null);
    }

    public function testSiteConfigRepresentationSentBackIsAccepted(): void
    {
        $this->actAs('admin');
        $body = $this->decode($this->apiGet('siteconfig/site-config'));
        unset($body['ID'], $body['meta'], $body['links']);
        $response = $this->apiPatch('siteconfig/site-config', $body);
        $this->assertSame(200, $response->getStatusCode());
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
