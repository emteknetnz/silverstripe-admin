<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\RefusalMessagesTest\RefusalRecord;
use SilverStripe\Admin\Tests\Contract\PageApiTestCase;
use SilverStripe\Core\Config\Config;
use stdClass;

class RefusalMessagesTest extends PageApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [RefusalRecord::class];

    private const URL = 'admin/api/refusal-test/records';

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => RefusalRecord::class, 'module' => 'refusal-test', 'name' => 'records'],
        ]);
    }

    private function createRecord(string $title = 'Original', string $code = 'C-1'): RefusalRecord
    {
        $record = RefusalRecord::create(['Title' => $title, 'Code' => $code]);
        $record->write();
        return $record;
    }

    private function recordUrl(RefusalRecord $record): string
    {
        return RefusalMessagesTest::URL . '/' . $record->ID;
    }

    private function item(string $value, ?string $field = null): array
    {
        $item = ['type' => 'error', 'code' => 'validation_failed', 'value' => $value];
        return $field === null ? $item : $item + ['field' => $field];
    }

    private function assertStored(RefusalRecord $record, string $title, string $code): void
    {
        $stored = RefusalRecord::get()->byID($record->ID);
        $this->assertSame($title, $stored->Title);
        $this->assertSame($code, $stored->Code);
    }

    public static function provideTwoEmptyRequiredFieldsGiveTwoItems(): array
    {
        return [
            'patch' => [
                'method' => 'PATCH',
                'body' => ['Title' => '', 'Code' => ''],
            ],
            'create with empty values' => [
                'method' => 'POST',
                'body' => ['Title' => '', 'Code' => ''],
            ],
            'create with no key' => [
                'method' => 'POST',
                'body' => new stdClass(),
            ],
        ];
    }

    #[DataProvider('provideTwoEmptyRequiredFieldsGiveTwoItems')]
    public function testTwoEmptyRequiredFieldsGiveTwoItems(string $method, array|object $body): void
    {
        $record = $this->createRecord();
        $count = RefusalRecord::get()->count();
        $this->actAs('editor');
        $url = $method === 'PATCH' ? $this->recordUrl($record) : RefusalMessagesTest::URL;
        $response = $this->send($method, $url, $body);
        $this->assertStatus(422, $response);
        $this->assertSame(
            [$this->item('"Title" is required', 'Title'), $this->item('"Code" is required', 'Code')],
            $this->decode($response)['errors']
        );
        $this->assertStored($record, 'Original', 'C-1');
        $this->assertSame($count, RefusalRecord::get()->count());
    }

    public function testARetryThatFixesOneFieldGivesTheOther(): void
    {
        $this->actAs('editor');
        $response = $this->send('POST', RefusalMessagesTest::URL, ['Title' => '', 'Code' => '']);
        $this->assertStatus(422, $response);
        $response = $this->send('POST', RefusalMessagesTest::URL, ['Title' => 'Fixed', 'Code' => '']);
        $this->assertStatus(422, $response);
        $this->assertSame([$this->item('"Code" is required', 'Code')], $this->decode($response)['errors']);
        $response = $this->send('POST', RefusalMessagesTest::URL, ['Title' => 'Fixed', 'Code' => 'C-2']);
        $this->assertStatus(201, $response);
        $this->assertSame(1, RefusalRecord::get()->filter('Title', 'Fixed')->count());
    }

    public static function provideAFormWithNoRecordGivesEveryMessage(): array
    {
        return [
            'both fields null' => [
                'body' => ['Link' => null, 'Text' => null],
                'linkMessage' => '"URL" is required',
            ],
            'a link that is not a URL' => [
                'body' => ['Link' => 'nonsense', 'Text' => ''],
                'linkMessage' => 'Please enter a valid URL including a protocol, e.g https://example.com',
            ],
        ];
    }

    #[DataProvider('provideAFormWithNoRecordGivesEveryMessage')]
    public function testAFormWithNoRecordGivesEveryMessage(array|object $body, string $linkMessage): void
    {
        $this->actAs('editor');
        $query = http_build_query(['context' => ['requireLinkText' => 1]]);
        $url = "admin/api/admin/forms/editor-external-link:validate?$query";
        $response = $this->send('POST', $url, $body, 'form-values');
        $this->assertStatus(422, $response);
        $this->assertSame(
            [$this->item($linkMessage, 'Link'), $this->item('"Link text" is required', 'Text')],
            $this->decode($response)['errors']
        );
    }

    public static function provideTheRecordValidateGivesEveryMessageInOrder(): array
    {
        return [
            'field, record, field' => [
                'title' => 'Three wrong',
                'expected' => [
                    ['value' => 'The title is wrong', 'field' => 'Title'],
                    ['value' => 'The record is wrong', 'field' => null],
                    ['value' => 'The code is wrong', 'field' => 'Code'],
                ],
            ],
            'html message' => [
                'title' => 'Html second',
                'expected' => [
                    ['value' => 'The title is wrong', 'field' => 'Title'],
                    ['value' => 'Bold & more', 'field' => null],
                ],
            ],
        ];
    }

    #[DataProvider('provideTheRecordValidateGivesEveryMessageInOrder')]
    public function testTheRecordValidateGivesEveryMessageInOrder(string $title, array $expected): void
    {
        $record = $this->createRecord();
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => $title]);
        $this->assertStatus(422, $response);
        $items = array_map(fn (array $row) => $this->item($row['value'], $row['field']), $expected);
        $this->assertSame($items, $this->decode($response)['errors']);
        $this->assertStored($record, 'Original', 'C-1');
    }

    public function testAMessageWithACodeKeepsItsField(): void
    {
        $record = $this->createRecord();
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => 'Coded']);
        $this->assertStatus(422, $response);
        $this->assertSame([$this->item('The title is taken', 'Title')], $this->decode($response)['errors']);
    }

    public static function provideOneMessageGivesOneItem(): array
    {
        return [
            'record validate' => [
                'title' => 'One wrong',
                'value' => 'The code is wrong',
                'field' => 'Code',
            ],
            'required field' => [
                'title' => '',
                'value' => '"Title" is required',
                'field' => 'Title',
            ],
            'exception with no message' => [
                'title' => 'No message',
                'value' => 'Validation error',
                'field' => null,
            ],
        ];
    }

    #[DataProvider('provideOneMessageGivesOneItem')]
    public function testOneMessageGivesOneItem(string $title, string $value, ?string $field): void
    {
        $record = $this->createRecord();
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => $title]);
        $this->assertStatus(422, $response);
        $this->assertSame([$this->item($value, $field)], $this->decode($response)['errors']);
        $this->assertStored($record, 'Original', 'C-1');
    }

    public function testASavedRecordIgnoresTheUnsentField(): void
    {
        $record = $this->createRecord('', '');
        $this->actAs('editor');
        $response = $this->send('PATCH', $this->recordUrl($record), ['Title' => '']);
        $this->assertSingleError(422, 'validation_failed', $response, 'Title');
    }

    public function testAnItemOfABatchKeepsOneError(): void
    {
        $record = $this->createRecord();
        $this->actAs('editor');
        $body = ['items' => [['ID' => $record->ID, 'Title' => '', 'Code' => '']]];
        $response = $this->send('PATCH', RefusalMessagesTest::URL, $body, 'list-batch-result');
        $this->assertStatus(200, $response);
        $decoded = $this->decode($response);
        $this->assertSame([], $decoded['items']);
        $this->assertCount(1, $decoded['errors']);
        $error = $decoded['errors'][0];
        $this->assertSame('validation_failed', $error['code']);
        $this->assertSame('Title', $error['field']);
        $this->assertSame(0, $error['index']);
        $this->assertSame($record->ID, $error['id']);
    }
}
