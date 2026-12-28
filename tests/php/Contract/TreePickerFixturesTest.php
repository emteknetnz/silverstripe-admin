<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\TreePickerSchemaTest\TreePickerRecord;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\FieldType\DBDatetime;

class TreePickerFixturesTest extends PageApiTestCase
{
    protected static $extra_dataobjects = [
        TreePickerRecord::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        DBDatetime::set_mock_now('2000-01-01 00:00:00');
        Config::modify()->merge(ResourceRegistry::class, 'served_classes', [
            [
                'class' => TreePickerRecord::class,
                'module' => 'admin',
                'name' => 'tree-picker-records',
                'variants' => ['settings' => ['method' => 'getSettingsFields']],
            ],
        ]);
    }

    /**
     * @return array<int, array>
     */
    private function walkFields(array $fields): array
    {
        $all = [];
        foreach ($fields as $field) {
            $all[] = $field;
            $all = array_merge($all, $this->walkFields($field['children'] ?? []));
        }
        return $all;
    }

    public function testFormSchemaPagesTreePickers(): void
    {
        $page = $this->createPage('About us');
        $record = TreePickerRecord::create(['Title' => 'Tree picker record', 'LinkedID' => $page->ID]);
        $record->write();
        $this->actAs('administrator');
        $url = 'admin/api/admin/tree-picker-records/' . $record->ID . '/schema';
        $response = $this->apiRequest('GET', $url, 'form-schema', fixture: 'pages-tree-pickers');
        $this->assertStatus(200, $response);
        $answer = $this->decode($response);
        $pickers = array_values(array_filter(
            $this->walkFields($answer['schema']['fields']),
            fn (array $field) => ($field['component'] ?? '') === 'ApiTreePicker'
        ));
        $this->assertSame(['LinkedID', 'LinkedPages'], array_column($pickers, 'name'));
        $values = array_column($answer['state']['fields'], 'value', 'name');
        $this->assertFalse($pickers[0]['data']['picker']['multiple']);
        $selected = [['ID' => (int) $page->ID, 'Title' => 'About us']];
        $this->assertSame($selected, $pickers[0]['data']['picker']['selected']);
        $this->assertSame((int) $page->ID, $values['LinkedID']);
        $this->assertTrue($pickers[1]['data']['picker']['multiple']);
        $this->assertSame([], $pickers[1]['data']['picker']['selected']);
        $this->assertSame([], $values['LinkedPages']);
    }
}
