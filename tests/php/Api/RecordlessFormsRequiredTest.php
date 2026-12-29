<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\Control\HTTPResponse;
use stdClass;

class RecordlessFormsRequiredTest extends PageApiTestCase
{
    protected $usesDatabase = true;

    private const BASE = 'admin/api/admin/forms/';

    private const GOOD_LINKS = [
        'editor-external-link' => 'https://example.com',
        'editor-email-link' => 'someone@example.com',
        'editor-phone-link' => '+64 21 123',
    ];

    private function validate(string $name, array|object $body, array $context = []): HTTPResponse
    {
        $query = $context ? '?' . http_build_query(['context' => $context]) : '';
        return $this->send('POST', RecordlessFormsRequiredTest::BASE . $name . ':validate' . $query, $body, 'form-values');
    }

    public static function provideALinkFormRequiresItsLink(): array
    {
        $rows = [];
        foreach (array_keys(RecordlessFormsRequiredTest::GOOD_LINKS) as $name) {
            $bodies = ['no key' => new stdClass(), 'empty' => ['Link' => ''], 'null' => ['Link' => null]];
            foreach ($bodies as $case => $body) {
                $rows["$name with $case"] = [
                    'name' => $name,
                    'body' => $body,
                ];
            }
        }
        return $rows;
    }

    #[DataProvider('provideALinkFormRequiresItsLink')]
    public function testALinkFormRequiresItsLink(string $name, array|object $body): void
    {
        $this->actAs('editor');
        $this->assertSingleError(422, 'validation_failed', $this->validate($name, $body), 'Link');
    }

    public static function provideLinkTextIsRequiredBesideTheLink(): array
    {
        $rows = [];
        foreach (RecordlessFormsRequiredTest::GOOD_LINKS as $name => $link) {
            $rows["$name with no Text"] = [
                'name' => $name,
                'body' => ['Link' => $link],
                'errorField' => 'Text',
            ];
            $rows["$name with empty Text"] = [
                'name' => $name,
                'body' => ['Link' => $link, 'Text' => ''],
                'errorField' => 'Text',
            ];
            $rows["$name with empty Link"] = [
                'name' => $name,
                'body' => ['Link' => '', 'Text' => 'Read more'],
                'errorField' => 'Link',
            ];
        }
        return $rows;
    }

    #[DataProvider('provideLinkTextIsRequiredBesideTheLink')]
    public function testLinkTextIsRequiredBesideTheLink(string $name, array $body, string $errorField): void
    {
        $this->actAs('editor');
        $response = $this->validate($name, $body, ['requireLinkText' => 1]);
        $this->assertSingleError(422, 'validation_failed', $response, $errorField);
    }

    public static function provideAGoodLinkAndTextAreAccepted(): array
    {
        $rows = [];
        foreach (RecordlessFormsRequiredTest::GOOD_LINKS as $name => $link) {
            $rows[$name] = [
                'name' => $name,
                'link' => $link,
            ];
        }
        return $rows;
    }

    #[DataProvider('provideAGoodLinkAndTextAreAccepted')]
    public function testAGoodLinkAndTextAreAccepted(string $name, string $link): void
    {
        $this->actAs('editor');
        $response = $this->validate($name, ['Link' => $link, 'Text' => 'Read more'], ['requireLinkText' => 1]);
        $this->assertStatus(200, $response);
        $this->assertSame($link, $this->decode($response)['values']['Link']);
        $this->assertSame('Read more', $this->decode($response)['values']['Text']);
    }

    public static function provideAGoodLinkIsAcceptedWithNoContext(): array
    {
        return RecordlessFormsRequiredTest::provideAGoodLinkAndTextAreAccepted();
    }

    #[DataProvider('provideAGoodLinkIsAcceptedWithNoContext')]
    public function testAGoodLinkIsAcceptedWithNoContext(string $name, string $link): void
    {
        $this->actAs('editor');
        $response = $this->validate($name, ['Link' => $link]);
        $this->assertStatus(200, $response);
        $this->assertSame($link, $this->decode($response)['values']['Link']);
    }
}
