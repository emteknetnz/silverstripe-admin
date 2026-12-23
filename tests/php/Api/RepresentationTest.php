<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\Api\RepresentationTest\RepresentationOther;
use SilverStripe\Admin\Tests\Api\RepresentationTest\RepresentationOwner;
use SilverStripe\Admin\Tests\Api\RepresentationTest\RepresentationPart;
use SilverStripe\Admin\Tests\Api\RepresentationTest\RepresentationRecord;
use SilverStripe\Admin\Tests\Api\RepresentationTest\RepresentationSingleton;
use SilverStripe\Admin\Tests\Api\RepresentationTest\RepresentationTag;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;

class RepresentationTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        RepresentationRecord::class,
        RepresentationOther::class,
        RepresentationTag::class,
        RepresentationPart::class,
        RepresentationOwner::class,
        RepresentationSingleton::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        $module = 'representation-test';
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            [
                'class' => RepresentationRecord::class,
                'module' => $module,
                'name' => 'records',
                'variants' => ['settings' => ['method' => 'getSettingsFields']],
            ],
            ['class' => RepresentationOwner::class, 'module' => $module, 'name' => 'owners'],
            ['class' => RepresentationPart::class, 'module' => $module, 'name' => 'parts'],
            [
                'class' => RepresentationSingleton::class,
                'module' => $module,
                'name' => 'singleton',
                'singleton' => true,
                'record_method' => 'current',
            ],
        ]);
    }

    private function createFullRecord(): RepresentationRecord
    {
        $other = RepresentationOther::create(['Title' => 'Other']);
        $other->write();
        $record = RepresentationRecord::create([
            'Title' => 'Tom & <Jerry>',
            'Body' => '<p>Hello <strong>world</strong></p>',
            'PriceAmount' => 12.5,
            'PriceCurrency' => 'NZD',
            'Code' => 'R-1',
            'Summary' => 'Short',
            'Internal' => 'Back office note',
            'OtherID' => $other->ID,
        ]);
        $record->write();
        foreach (['One', 'Two'] as $title) {
            $tag = RepresentationTag::create(['Title' => $title]);
            $tag->write();
            $record->Tags()->add($tag);
        }
        return $record;
    }

    private function createEmptyRecord(): RepresentationRecord
    {
        $record = RepresentationRecord::create(['Title' => 'Empty']);
        $record->write();
        return $record;
    }

    private function recordUrl(RepresentationRecord $record): string
    {
        return 'admin/api/representation-test/records/' . $record->ID;
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function readRecord(string $url): array
    {
        $response = $this->apiGet($url, 'record');
        $this->assertStatus(200, $response);
        return $this->decode($response);
    }

    private function readEtag(string $url): string
    {
        return $this->readRecord($url)['meta']['etag'];
    }

    private function unhashed(string $name): string
    {
        return Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/Api/RepresentationTest/' . $name;
    }

    private function assertShippedSlots(array $slots): void
    {
        $keys = array_keys($slots);
        sort($keys);
        $this->assertSame(['actions', 'form-bottom', 'form-top'], $keys);
        $this->assertSame([], $slots['actions']);
        $this->assertSame([], $slots['form-bottom']);
        $this->assertCount(1, $slots['form-top']);
        $this->assertMatchesRegularExpression(
            '#^' . preg_quote(
                Director::baseURL() . '_resources/vendor/silverstripe/admin/client/dist/esm/slots/RecordStatus.js',
                '#'
            ) . '(\?h=[0-9a-f]{12})?$#',
            $slots['form-top'][0]
        );
    }

    private function createOwner(): RepresentationOwner
    {
        $part = RepresentationPart::create(['Title' => 'Part']);
        $part->write();
        $owner = RepresentationOwner::create(['Title' => 'Owner', 'PartID' => $part->ID]);
        $owner->write();
        $owner->publishRecursive();
        return $owner;
    }

    public function testRecordHoldsItsFormModelFieldsWithTypedRelationValues(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $response = $this->apiGet($this->recordUrl($record), 'record');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(['Body', 'Code', 'ID', 'OtherID', 'Price', 'Tags', 'Title', 'links', 'meta'], $keys);
        $this->assertSame((int) $record->ID, $body['ID']);
        $this->assertSame('Tom & <Jerry>', $body['Title']);
        $this->assertSame('<p>Hello <strong>world</strong></p>', $body['Body']);
        $this->assertSame('R-1', $body['Code']);
        $priceKeys = array_keys($body['Price']);
        sort($priceKeys);
        $this->assertSame(['Amount', 'Currency'], $priceKeys);
        $this->assertSame('NZD', $body['Price']['Currency']);
        $this->assertTrue(is_int($body['Price']['Amount']) || is_float($body['Price']['Amount']));
        $this->assertEquals(12.5, $body['Price']['Amount']);
        $this->assertSame((int) $record->OtherID, $body['OtherID']);
        $tagIDs = $body['Tags'];
        sort($tagIDs);
        $expected = $record->Tags()->column('ID');
        sort($expected);
        $this->assertSame(array_map('intval', $expected), $tagIDs);
    }

    public function testEmptyRelationsAreZeroAndEmptyList(): void
    {
        $this->actAs('administrator');
        $record = $this->createEmptyRecord();
        $response = $this->apiGet($this->recordUrl($record), 'record');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(0, $body['OtherID']);
        $this->assertSame([], $body['Tags']);
        $this->assertIsArray(json_decode((string) $response->getBody())->Tags);
    }

    public function testMetaAndLinksOfPlainRecord(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $url = $this->recordUrl($record);
        $response = $this->apiGet($url, 'record');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $metaKeys = array_keys($body['meta']);
        sort($metaKeys);
        $this->assertSame(['can', 'className', 'etag', 'extensions', 'slots', 'title'], $metaKeys);
        $this->assertSame([], $body['meta']['extensions']);
        $this->assertIsArray(json_decode((string) $response->getBody())->meta->extensions);
        $this->assertShippedSlots($body['meta']['slots']);
        $this->assertSame(RepresentationRecord::class, $body['meta']['className']);
        $can = $body['meta']['can'];
        ksort($can);
        $this->assertSame(['approve' => true, 'delete' => true, 'edit' => true], $can);
        $this->assertMatchesRegularExpression('/^"[0-9a-f]+"$/', $body['meta']['etag']);
        $this->assertSame($body['meta']['etag'], $response->getHeader('ETag'));
        $this->assertStringContainsString('no-store', $response->getHeader('Cache-Control'));
        $this->assertEquals([
            'self' => Director::baseURL() . $url,
            'schema' => Director::baseURL() . $url . '/schema',
        ], $body['links']);
    }

    public static function provideMetaCanFollowsUser(): array
    {
        return [
            'editor' => [
                'role' => 'editor',
                'expected' => ['approve' => false, 'delete' => false, 'edit' => true],
            ],
            'viewer' => [
                'role' => 'viewer',
                'expected' => ['approve' => false, 'delete' => false, 'edit' => false],
            ],
            'no-permissions' => [
                'role' => 'no-permissions',
                'expected' => ['approve' => false, 'delete' => false, 'edit' => false],
            ],
        ];
    }

    #[DataProvider('provideMetaCanFollowsUser')]
    public function testMetaCanFollowsUser(string $role, array $expected): void
    {
        $record = $this->createFullRecord();
        $this->actAs($role);
        $response = $this->apiGet($this->recordUrl($record), 'record');
        $this->assertStatus(200, $response);
        $can = $this->decode($response)['meta']['can'];
        ksort($can);
        $this->assertSame($expected, $can);
    }

    public function testTokenIsTheSameForEveryUser(): void
    {
        $record = $this->createFullRecord();
        $tokens = [];
        foreach (['administrator', 'viewer', 'no-permissions'] as $role) {
            $this->actAs($role);
            $response = $this->apiGet($this->recordUrl($record), 'record');
            $this->assertStatus(200, $response);
            $etag = $this->decode($response)['meta']['etag'];
            $this->assertSame($etag, $response->getHeader('ETag'));
            $tokens[] = $etag;
        }
        $this->assertCount(1, array_unique($tokens));
    }

    public function testRepresentedEditAndManyManyChangeMoveTheToken(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $url = $this->recordUrl($record);
        $first = $this->readEtag($url);
        $record->Title = 'Tom & Jerry 2';
        $record->write();
        $second = $this->readEtag($url);
        $tag = RepresentationTag::create(['Title' => 'Three']);
        $tag->write();
        $record->Tags()->add($tag);
        $response = $this->apiGet($url, 'record');
        $this->assertStatus(200, $response);
        $third = $this->decode($response)['meta']['etag'];
        $this->assertCount(3, array_unique([$first, $second, $third]));
        $this->assertCount(3, $this->decode($response)['Tags']);
    }

    public function testEditOfUnrepresentedValueLeavesTokenAsItWas(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $url = $this->recordUrl($record);
        $before = $this->readEtag($url);
        $record->Internal = 'Changed note';
        $record->write();
        $this->assertSame($before, $this->readEtag($url));
        $record->forceChange();
        $record->write();
        $this->assertSame($before, $this->readEtag($url));
    }

    public function testVariantHasItsOwnKeysLinksAndToken(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $url = $this->recordUrl($record);
        $settingsUrl = $url . '?variant=settings';
        $response = $this->apiGet($settingsUrl, 'record');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(['ID', 'Summary', 'links', 'meta'], $keys);
        $this->assertSame('Short', $body['Summary']);
        $this->assertEquals([
            'self' => Director::baseURL() . $settingsUrl,
            'schema' => Director::baseURL() . $url . '/schema?variant=settings',
        ], $body['links']);
        $this->assertSame($body['meta']['etag'], $response->getHeader('ETag'));
        $settingsStart = $body['meta']['etag'];
        $contentStart = $this->readEtag($url);
        $record->Title = 'New title';
        $record->write();
        $settingsAfterTitle = $this->readEtag($settingsUrl);
        $contentAfterTitle = $this->readEtag($url);
        $this->assertSame($settingsStart, $settingsAfterTitle);
        $this->assertNotSame($contentStart, $contentAfterTitle);
        $record->Summary = 'New summary';
        $record->write();
        $this->assertNotSame($settingsAfterTitle, $this->readEtag($settingsUrl));
        $this->assertSame($contentAfterTitle, $this->readEtag($url));
    }

    public function testReadIsNeverAnswered304(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $url = $this->recordUrl($record);
        $etag = $this->readEtag($url);
        $response = $this->apiRequest('GET', $url, 'record', null, ['If-None-Match' => $etag]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame((int) $record->ID, $body['ID']);
        $this->assertSame($etag, $body['meta']['etag']);
    }

    public function testPublishStateLiveReadAndPublishLeavesTokenAlone(): void
    {
        $this->actAs('administrator');
        $part = RepresentationPart::create(['Title' => 'First']);
        $part->write();
        $url = 'admin/api/representation-test/parts/' . $part->ID;
        $draft = $this->readRecord($url);
        $this->assertSame('draft', $draft['meta']['status']);
        $this->assertArrayNotHasKey('ownedChanges', $draft['meta']);
        $part->publishSingle();
        $published = $this->readRecord($url);
        $this->assertSame('published', $published['meta']['status']);
        $this->assertSame($draft['meta']['etag'], $published['meta']['etag']);
        $part->Title = 'Second';
        $part->write();
        $modified = $this->readRecord($url);
        $this->assertSame('modified', $modified['meta']['status']);
        $this->assertSame('Second', $modified['Title']);
        $this->assertTrue($modified['meta']['can']['edit']);
        $liveResponse = $this->apiGet($url . '?stage=Live', 'record');
        $this->assertStatus(200, $liveResponse);
        $live = $this->decode($liveResponse);
        $this->assertSame('First', $live['Title']);
        $this->assertFalse($live['meta']['can']['edit']);
    }

    public function testOwnedChangesRollsUpOwnedDraftChange(): void
    {
        $this->actAs('administrator');
        $owner = $this->createOwner();
        $url = 'admin/api/representation-test/owners/' . $owner->ID;
        $first = $this->readRecord($url);
        $this->assertSame('published', $first['meta']['status']);
        $this->assertSame(false, $first['meta']['ownedChanges']);
        $part = $owner->Part();
        $part->Title = 'Part changed';
        $part->write();
        $second = $this->readRecord($url);
        $this->assertSame('published', $second['meta']['status']);
        $this->assertSame(true, $second['meta']['ownedChanges']);
    }

    public function testOwnedChangesConfigLeavesKeyInSingleRecord(): void
    {
        Config::modify()->set(RecordRepresenter::class, 'owned_changes', false);
        $this->actAs('administrator');
        $owner = $this->createOwner();
        $body = $this->readRecord('admin/api/representation-test/owners/' . $owner->ID);
        $this->assertArrayHasKey('ownedChanges', $body['meta']);
        $this->assertSame(false, $body['meta']['ownedChanges']);
    }

    public function testSingletonIsReadAtItsAddress(): void
    {
        $singleton = RepresentationSingleton::current();
        $singleton->Title = 'Site';
        $singleton->write();
        $url = 'admin/api/representation-test/singleton';
        $this->actAs('administrator');
        $response = $this->apiGet($url, 'record');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame((int) $singleton->ID, $body['ID']);
        $this->assertSame('Site', $body['Title']);
        $this->assertEquals([
            'self' => Director::baseURL() . $url,
            'schema' => Director::baseURL() . $url . '/schema',
        ], $body['links']);
        $this->assertSame($body['meta']['etag'], $response->getHeader('ETag'));
        $this->assertStringContainsString('no-store', $response->getHeader('Cache-Control'));
        $this->actAs('no-permissions');
        $denied = $this->apiRequest('GET', $url, 'record');
        $this->assertStatus(403, $denied);
        $this->assertSame('forbidden', $this->decode($denied)['errors'][0]['code']);
    }

    public function testAddressesThatAreNotRecordsStayNotFound(): void
    {
        $this->actAs('administrator');
        $singleton = RepresentationSingleton::current();
        $record = $this->createEmptyRecord();
        $urls = [
            'admin/api/representation-test/singleton/' . $singleton->ID,
            'admin/api/representation-test/records/999999',
            $this->recordUrl($record) . '/extra',
        ];
        foreach ($urls as $url) {
            $response = $this->apiRequest('GET', $url, 'record');
            $this->assertStatus(404, $response);
            $this->assertSame('not_found', $this->decode($response)['errors'][0]['code']);
        }
    }

    public function testRegisteredClassGivesComponentFileExtensionsAndSlotsOnRecordAndRow(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $module = 'silverstripe/admin:tests/php/Api/RepresentationTest/';
        Config::modify()->set(ComponentRegistry::class, RepresentationRecord::class, [
            'component' => $module . 'record.js',
            'extensions' => ['a' => $module . 'a.js', 'b' => $module . 'b.js'],
            'slots' => ['form-bottom' => ['note' => $module . 'note.js']],
        ]);
        $meta = $this->readRecord($this->recordUrl($record))['meta'];
        $this->assertSame($this->unhashed('record.js'), $meta['componentFile']);
        $this->assertSame([$this->unhashed('a.js'), $this->unhashed('b.js')], $meta['extensions']);
        $this->assertSame([$this->unhashed('note.js')], $meta['slots']['form-bottom']);
        $this->assertSame([], $meta['slots']['actions']);
        $this->assertCount(1, $meta['slots']['form-top']);
        $this->assertStringContainsString('client/dist/esm/slots/RecordStatus.js', $meta['slots']['form-top'][0]);
        $response = $this->apiGet('admin/api/representation-test/records', 'paged-list');
        $this->assertStatus(200, $response);
        $rows = array_values(array_filter(
            $this->decode($response)['items'],
            fn (array $item) => $item['ID'] === (int) $record->ID
        ));
        $this->assertCount(1, $rows);
        $rowMeta = $rows[0]['meta'];
        $this->assertSame($this->unhashed('record.js'), $rowMeta['componentFile']);
        $this->assertSame($meta['extensions'], $rowMeta['extensions']);
        $this->assertFalse(array_key_exists('slots', $rowMeta));
    }

    public function testListRowOfClassWithNoRegistryEntryHasEmptyExtensionsOnly(): void
    {
        $this->actAs('administrator');
        $record = $this->createFullRecord();
        $response = $this->apiGet('admin/api/representation-test/records', 'paged-list');
        $this->assertStatus(200, $response);
        $rows = array_values(array_filter(
            $this->decode($response)['items'],
            fn (array $item) => $item['ID'] === (int) $record->ID
        ));
        $this->assertCount(1, $rows);
        $this->assertSame([], $rows[0]['meta']['extensions']);
        $this->assertFalse(array_key_exists('componentFile', $rows[0]['meta']));
        $this->assertFalse(array_key_exists('slots', $rows[0]['meta']));
        $objects = json_decode((string) $response->getBody())->items;
        $objectRows = array_values(array_filter($objects, fn (object $item) => $item->ID === (int) $record->ID));
        $this->assertIsArray($objectRows[0]->meta->extensions);
    }
}
