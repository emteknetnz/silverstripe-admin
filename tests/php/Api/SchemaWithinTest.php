<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\Api\SchemaWithinTest\WithinCompositeField;
use SilverStripe\Admin\Tests\Api\SchemaWithinTest\WithinNote;
use SilverStripe\Admin\Tests\Api\SchemaWithinTest\WithinParent;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Forms\TextField;

class SchemaWithinTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        WithinParent::class,
        WithinNote::class,
    ];

    private const RESOURCE = 'silverstripe/admin:tests/php/Api/SchemaWithinTest/';

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => WithinParent::class, 'module' => 'within-test', 'name' => 'parents'],
            ['class' => WithinNote::class, 'module' => 'within-test', 'name' => 'notes'],
        ]);
    }

    private function url(string $name): string
    {
        return Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/Api/SchemaWithinTest/' . $name;
    }

    private function readFields(string $url): array
    {
        $response = $this->apiGet($url, 'form-schema');
        $this->assertStatus(200, $response);
        $answer = json_decode((string) $response->getBody(), true);
        return $this->walkFields($answer['schema']['fields']);
    }

    private function walkFields(array $fields): array
    {
        $all = [];
        foreach ($fields as $field) {
            $all[] = $field;
            $all = array_merge($all, $this->walkFields($field['children'] ?? []));
        }
        return $all;
    }

    private function fieldNamed(array $fields, string $name): array
    {
        $matching = array_values(array_filter(
            $fields,
            fn (array $field) => $field['name'] === $name && !array_key_exists('children', $field)
        ));
        $this->assertCount(1, $matching);
        return $matching[0];
    }

    public function testWithinEntryOnTheRecordClassReachesComponentFilePastTabAndTabSet(): void
    {
        Config::modify()->set(ComponentRegistry::class, TextField::class, [
            'component' => self::RESOURCE . 'text.js',
            'exact' => true,
            'within' => [
                WithinCompositeField::class => self::RESOURCE . 'composite.js',
                WithinParent::class => self::RESOURCE . 'parent.js',
            ],
        ]);
        $this->actAs('administrator');
        $parent = WithinParent::create(['Title' => 'P']);
        $parent->write();
        $fields = $this->readFields('admin/api/within-test/parents/' . $parent->ID . '/schema');
        $this->assertSame($this->url('parent.js'), $this->fieldNamed($fields, 'Title')['componentFile']);
        $this->assertSame($this->url('composite.js'), $this->fieldNamed($fields, 'Subtitle')['componentFile']);
        $structural = array_filter($fields, fn (array $field) => in_array($field['name'], ['Root', 'Main'], true));
        $this->assertNotEmpty($structural);
        foreach ($structural as $field) {
            $this->assertArrayNotHasKey('componentFile', $field);
        }
    }

    public static function provideNestedDetailFormWalkStopsAtItsOwnRecord(): array
    {
        return [
            'note key' => [
                'hasNoteKey' => true,
                'expected' => 'note.js',
            ],
            'parent key only' => [
                'hasNoteKey' => false,
                'expected' => 'text.js',
            ],
        ];
    }

    #[DataProvider('provideNestedDetailFormWalkStopsAtItsOwnRecord')]
    public function testNestedDetailFormWalkStopsAtItsOwnRecord(bool $hasNoteKey, string $expected): void
    {
        $within = [WithinParent::class => self::RESOURCE . 'parent.js'];
        if ($hasNoteKey) {
            $within[WithinNote::class] = self::RESOURCE . 'note.js';
        }
        Config::modify()->set(ComponentRegistry::class, TextField::class, [
            'component' => self::RESOURCE . 'text.js',
            'exact' => true,
            'within' => $within,
        ]);
        $this->actAs('administrator');
        $parent = WithinParent::create(['Title' => 'P']);
        $parent->write();
        $note = WithinNote::create(['Title' => 'N', 'ParentID' => $parent->ID]);
        $note->write();
        $fields = $this->readFields('admin/api/within-test/notes/' . $note->ID . '/schema');
        $this->assertSame($this->url($expected), $this->fieldNamed($fields, 'Title')['componentFile']);
    }
}
