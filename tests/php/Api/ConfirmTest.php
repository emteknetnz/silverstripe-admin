<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\ConfirmTest\ConfirmOther;
use SilverStripe\Admin\Tests\Api\ConfirmTest\ConfirmRecord;
use SilverStripe\Admin\Tests\Api\ConfirmTest\RetitleHandler;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\SecurityToken;

class ConfirmTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        ConfirmRecord::class,
        ConfirmOther::class,
    ];

    private const BASE = 'admin/api/confirm-test/';

    /**
     * @var array<string, int>
     */
    private array $ids = [];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => ConfirmRecord::class, 'module' => 'confirm-test', 'name' => 'records'],
            ['class' => ConfirmOther::class, 'module' => 'confirm-test', 'name' => 'others'],
        ]);
        Config::modify()->set(OperationRegistry::class, 'operations', [
            ['name' => 'touch', 'classes' => [ConfirmRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'confirm' => 'confirmTouch'],
            ['name' => 'shout', 'classes' => [ConfirmRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class, 'confirm' => 'confirmShout'],
            ['name' => 'plain', 'classes' => [ConfirmRecord::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class],
            ['name' => 'poke', 'classes' => [ConfirmOther::class], 'can' => 'canEdit', 'handler' => RetitleHandler::class],
        ]);
        foreach ([[ConfirmRecord::class, 'First'], [ConfirmRecord::class, 'Loud'], [ConfirmRecord::class, 'Quiet'], [ConfirmOther::class, 'Other']] as [$class, $title]) {
            $record = $class::create(['Title' => $title]);
            $record->write();
            $this->ids[$title] = $record->ID;
        }
    }

    private function send(string $method, string $url, array|object|null $body = null, string $schema = 'record'): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, ConfirmTest::BASE . $url, $schema, $body, ['X-SecurityID' => 'jig-token']);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function sortedConfirm(array $body): array
    {
        $this->assertArrayHasKey('confirm', $body['meta']);
        $confirm = $body['meta']['confirm'];
        ksort($confirm);
        return $confirm;
    }

    public static function provideRecordCarriesTheMessagesOfItsOperations(): array
    {
        return [
            'editor' => [
                'role' => 'editor',
                'title' => 'First',
                'expected' => ['touch' => 'Touch First as jig-editor@example.com?'],
            ],
            'administrator' => [
                'role' => 'administrator',
                'title' => 'First',
                'expected' => ['touch' => 'Touch First as jig-admin@example.com?'],
            ],
            'two messages' => [
                'role' => 'editor',
                'title' => 'Loud',
                'expected' => ['shout' => 'Shout at Loud?', 'touch' => 'Touch Loud as jig-editor@example.com?'],
            ],
        ];
    }

    #[DataProvider('provideRecordCarriesTheMessagesOfItsOperations')]
    public function testRecordCarriesTheMessagesOfItsOperations(string $role, string $title, array $expected): void
    {
        $this->actAs($role);
        $response = $this->send('GET', 'records/' . $this->ids[$title]);
        $this->assertStatus(200, $response);
        $this->assertSame($expected, $this->sortedConfirm($this->decode($response)));
    }

    public function testRecordWithNoMessageHasNoConfirmKey(): void
    {
        $this->actAs('editor');
        $quiet = $this->send('GET', 'records/' . $this->ids['Quiet']);
        $this->assertStatus(200, $quiet);
        $this->assertArrayNotHasKey('confirm', $this->decode($quiet)['meta']);
        $other = $this->send('GET', 'others/' . $this->ids['Other']);
        $this->assertStatus(200, $other);
        $this->assertArrayNotHasKey('confirm', $this->decode($other)['meta']);
    }

    public function testListRowsHaveNoConfirmKey(): void
    {
        $this->actAs('editor');
        $response = $this->send('GET', 'records', null, 'paged-list');
        $this->assertStatus(200, $response);
        $items = $this->decode($response)['items'];
        $this->assertCount(3, $items);
        foreach ($items as $item) {
            $this->assertArrayNotHasKey('confirm', $item['meta']);
        }
    }

    public function testPatchAndOperationAnswersCarryConfirmBuiltFromTheStoredRecord(): void
    {
        $this->actAs('editor');
        $id = $this->ids['First'];
        $patched = $this->send('PATCH', "records/$id", ['Title' => 'Renamed']);
        $this->assertStatus(200, $patched);
        $this->assertSame(['touch' => 'Touch Renamed as jig-editor@example.com?'], $this->sortedConfirm($this->decode($patched)));
        $acted = $this->send('POST', "records/$id:plain", ['Title' => 'Loud']);
        $this->assertStatus(200, $acted);
        $this->assertSame(
            ['shout' => 'Shout at Loud?', 'touch' => 'Touch Loud as jig-editor@example.com?'],
            $this->sortedConfirm($this->decode($acted))
        );
    }
}
