<?php

namespace SilverStripe\Admin\Tests\Contract;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\ORM\FieldType\DBDatetime;

class EditorFixturesTest extends PageApiTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        DBDatetime::set_mock_now('2000-01-01 00:00:00');
    }

    public static function provideLinkFormIsRecorded(): array
    {
        $rows = [];
        foreach (['internal', 'external', 'anchor', 'email', 'phone'] as $type) {
            $form = "editor-$type-link";
            $rows[$form] = [
                'form' => $form,
                'requireLinkText' => false,
            ];
            $rows["$form-text"] = [
                'form' => $form,
                'requireLinkText' => true,
            ];
        }
        return $rows;
    }

    #[DataProvider('provideLinkFormIsRecorded')]
    public function testLinkFormIsRecorded(string $form, bool $requireLinkText): void
    {
        $this->actAs('administrator');
        $query = $requireLinkText ? '?context[requireLinkText]=1' : '';
        $label = $requireLinkText ? "$form-text" : $form;
        $response = $this->apiRequest('GET', "admin/api/admin/forms/$form/schema$query", 'form-schema', fixture: $label);
        $this->assertStatus(200, $response);
        $schema = $this->decode($response)['schema'];
        $this->assertSame("ApiForm_forms_$form", $schema['name']);
        $this->assertSame($requireLinkText, in_array('Text', array_column($schema['fields'], 'name'), true));
    }

    public function testReadOnlyPageWithContentIsRecorded(): void
    {
        $page = $this->createPage('About us', 0, \Page::class, ['Content' => '<p>Hello <strong>world</strong></p>']);
        $this->setSiteConfig('Anyone', 'OnlyTheseUsers');
        $this->actAs('viewer');
        $response = $this->apiRequest('GET', $this->pageUrl($page, '/schema'), 'form-schema', fixture: 'page-readonly');
        $this->assertStatus(200, $response);
        $entries = array_values(array_filter(
            $this->decode($response)['state']['fields'],
            fn (array $entry) => $entry['name'] === 'Content' && !str_ends_with($entry['id'], '_Group')
        ));
        $this->assertCount(1, $entries);
        $this->assertSame(['html' => '<p>Hello <strong>world</strong></p>'], $entries[0]['value']);
    }
}
