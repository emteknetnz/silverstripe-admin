<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\OwnerSourceTest\OwnerSourceOwner;
use SilverStripe\Admin\Tests\Api\OwnerSourceTest\OwnerSourcePart;
use SilverStripe\Admin\Tests\Api\OwnerSourceTest\OwnerSourcePicker;
use SilverStripe\Admin\Tests\Api\OwnerSourceTest\StampHandler;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\SecurityToken;

class OwnerSourceTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        OwnerSourceOwner::class,
        OwnerSourcePart::class,
        OwnerSourcePicker::class,
    ];

    private const BASE = 'admin/api/owner-source-test/';

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ['class' => OwnerSourceOwner::class, 'module' => 'owner-source-test', 'name' => 'owners'],
            ['class' => OwnerSourcePart::class, 'module' => 'owner-source-test', 'name' => 'parts', 'owner' => 'Owner'],
            ['class' => OwnerSourcePicker::class, 'module' => 'owner-source-test', 'name' => 'pickers'],
        ]);
        Config::modify()->set(OperationRegistry::class, 'operations', [
            ['name' => 'stamp', 'classes' => [OwnerSourcePart::class], 'can' => 'canStamp', 'handler' => StampHandler::class],
        ]);
        $this->actAs('editor');
    }

    private function send(string $method, string $url, array|object|null $body = null, string $schema = 'record'): HTTPResponse
    {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        return $this->apiRequest($method, OwnerSourceTest::BASE . $url, $schema, $body, ['X-SecurityID' => 'jig-token']);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function createOwner(string $title, bool $isOpen): OwnerSourceOwner
    {
        $owner = OwnerSourceOwner::create(['Title' => $title, 'IsOpen' => $isOpen]);
        $owner->write();
        return $owner;
    }

    private function createPart(bool $isOwnerOpen, bool $partAllows): OwnerSourcePart
    {
        $owner = $this->createOwner('Owner', $isOwnerOpen);
        $part = OwnerSourcePart::create(['Title' => 'Part', 'Allows' => $partAllows, 'OwnerID' => $owner->ID]);
        $part->write();
        return $part;
    }

    private function assertForbidden(HTTPResponse $response): void
    {
        $this->assertStatus(403, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('forbidden', $errors[0]['code']);
        $this->assertArrayNotHasKey('field', $errors[0]);
    }

    private function storedPart(int|string $id): ?OwnerSourcePart
    {
        return OwnerSourcePart::get()->byID($id);
    }

    public static function provideOwnerDecidesPatch(): array
    {
        return [
            'owner refuses, part allows' => [
                'isOwnerOpen' => false,
                'partAllows' => true,
                'isAllowed' => false,
            ],
            'owner allows, part refuses' => [
                'isOwnerOpen' => true,
                'partAllows' => false,
                'isAllowed' => true,
            ],
        ];
    }

    #[DataProvider('provideOwnerDecidesPatch')]
    public function testOwnerDecidesPatch(bool $isOwnerOpen, bool $partAllows, bool $isAllowed): void
    {
        $part = $this->createPart($isOwnerOpen, $partAllows);
        $response = $this->send('PATCH', "parts/{$part->ID}", ['Title' => 'Changed']);
        if (!$isAllowed) {
            $this->assertForbidden($response);
            $this->assertSame('Part', $this->storedPart($part->ID)->Title);
            return;
        }
        $this->assertStatus(200, $response);
        $this->assertSame('Changed', $this->decode($response)['Title']);
        $this->assertSame('Changed', $this->storedPart($part->ID)->Title);
    }

    public static function provideOwnerDecidesDelete(): array
    {
        return [
            'owner refuses, part allows' => [
                'isOwnerOpen' => false,
                'partAllows' => true,
                'isAllowed' => false,
            ],
            'owner allows, part refuses' => [
                'isOwnerOpen' => true,
                'partAllows' => false,
                'isAllowed' => true,
            ],
        ];
    }

    #[DataProvider('provideOwnerDecidesDelete')]
    public function testOwnerDecidesDelete(bool $isOwnerOpen, bool $partAllows, bool $isAllowed): void
    {
        $part = $this->createPart($isOwnerOpen, $partAllows);
        $response = $this->send('DELETE', "parts/{$part->ID}");
        if (!$isAllowed) {
            $this->assertForbidden($response);
            $this->assertNotNull($this->storedPart($part->ID));
            return;
        }
        $this->assertStatus(204, $response);
        $this->assertNull($this->storedPart($part->ID));
    }

    public static function provideOwnerDecidesRecordOperation(): array
    {
        return [
            'owner refuses, part allows' => [
                'isOwnerOpen' => false,
                'partAllows' => true,
                'isAllowed' => false,
            ],
            'owner allows, part refuses' => [
                'isOwnerOpen' => true,
                'partAllows' => false,
                'isAllowed' => true,
            ],
        ];
    }

    #[DataProvider('provideOwnerDecidesRecordOperation')]
    public function testOwnerDecidesRecordOperation(bool $isOwnerOpen, bool $partAllows, bool $isAllowed): void
    {
        $part = $this->createPart($isOwnerOpen, $partAllows);
        $response = $this->send('POST', "parts/{$part->ID}:stamp", (object) []);
        if (!$isAllowed) {
            $this->assertForbidden($response);
            $this->assertSame('Part', $this->storedPart($part->ID)->Title);
            return;
        }
        $this->assertStatus(200, $response);
        $this->assertSame('Stamped', $this->decode($response)['Title']);
        $this->assertSame('Stamped', $this->storedPart($part->ID)->Title);
    }

    public static function provideOwnerDecidesMetaCan(): array
    {
        return [
            'owner refuses, part allows' => [
                'isOwnerOpen' => false,
                'partAllows' => true,
                'isAllowed' => false,
            ],
            'owner allows, part refuses' => [
                'isOwnerOpen' => true,
                'partAllows' => false,
                'isAllowed' => true,
            ],
        ];
    }

    #[DataProvider('provideOwnerDecidesMetaCan')]
    public function testOwnerDecidesMetaCan(bool $isOwnerOpen, bool $partAllows, bool $isAllowed): void
    {
        $part = $this->createPart($isOwnerOpen, $partAllows);
        $response = $this->send('GET', "parts/{$part->ID}");
        $this->assertStatus(200, $response);
        $can = $this->decode($response)['meta']['can'];
        ksort($can);
        $this->assertSame(['delete' => $isAllowed, 'edit' => $isAllowed, 'stamp' => $isAllowed], $can);
    }

    public static function provideOwnerDecidesRelationLink(): array
    {
        return [
            'owner refuses, part allows' => [
                'isOwnerOpen' => false,
                'partAllows' => true,
                'isAllowed' => false,
            ],
            'owner allows, part refuses' => [
                'isOwnerOpen' => true,
                'partAllows' => false,
                'isAllowed' => true,
            ],
        ];
    }

    #[DataProvider('provideOwnerDecidesRelationLink')]
    public function testOwnerDecidesRelationLink(bool $isOwnerOpen, bool $partAllows, bool $isAllowed): void
    {
        $part = $this->createPart($isOwnerOpen, $partAllows);
        $currentOwnerID = $part->OwnerID;
        $newParent = $this->createOwner('Parent', true);
        $response = $this->send('PUT', "owners/{$newParent->ID}/parts/{$part->ID}");
        if (!$isAllowed) {
            $this->assertForbidden($response);
            $this->assertSame((string) $currentOwnerID, (string) $this->storedPart($part->ID)->OwnerID);
            return;
        }
        $this->assertStatus(204, $response);
        $this->assertSame((string) $newParent->ID, (string) $this->storedPart($part->ID)->OwnerID);
    }

    public function testOwnerSourcedListLeavesOutRowWithoutOwner(): void
    {
        $this->createPart(true, true);
        OwnerSourcePart::create(['Title' => 'Ownerless', 'Allows' => true, 'OwnerID' => 0])->write();
        $response = $this->send('GET', 'parts', null, 'paged-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(['Part'], array_column($body['items'], 'Title'));
        $this->assertSame(1, $body['total']);
    }

    public function testPostToOwnerSourcedResourceIsRefused(): void
    {
        $response = $this->send('POST', 'parts', ['Title' => 'New']);
        $this->assertStatus(403, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame('forbidden', $errors[0]['code']);
        $this->assertSame(0, OwnerSourcePart::get()->count());
    }

    public function testApiRootCanCreateOfOwnerSourcedResource(): void
    {
        $response = $this->apiGet('admin/api', 'api-root');
        $this->assertStatus(200, $response);
        $resources = $this->decode($response)['modules']['owner-source-test']['resources'];
        $partsCan = $resources['parts']['can'];
        ksort($partsCan);
        $this->assertSame(['create' => false, 'view' => true], $partsCan);
        $ownersCan = $resources['owners']['can'];
        ksort($ownersCan);
        $this->assertSame(['create' => true, 'view' => true], $ownersCan);
    }

    public function testOwnerSourcedRecordIsCreatedBelowItsOwner(): void
    {
        $owner = $this->createOwner('Owner', true);
        $response = $this->send('POST', "owners/{$owner->ID}/parts", ['Title' => 'Made']);
        $this->assertStatus(201, $response);
        $parts = OwnerSourcePart::get();
        $this->assertCount(1, $parts);
        $this->assertSame('Made', $parts->first()->Title);
        $this->assertSame((string) $owner->ID, (string) $parts->first()->OwnerID);
    }

    public static function providePartWithoutOwnerIsNotFound(): array
    {
        return [
            'editor' => ['role' => 'editor'],
            'administrator' => ['role' => 'administrator'],
        ];
    }

    #[DataProvider('providePartWithoutOwnerIsNotFound')]
    public function testPartWithoutOwnerIsNotFound(string $role): void
    {
        $this->actAs($role);
        $orphans = [
            OwnerSourcePart::create(['Title' => 'Ownerless', 'Allows' => true, 'OwnerID' => 0]),
            OwnerSourcePart::create(['Title' => 'Ownerless', 'Allows' => true, 'OwnerID' => 99999]),
        ];
        foreach ($orphans as $orphan) {
            $orphan->write();
            $requests = [['GET', null], ['PATCH', ['Title' => 'Changed']], ['DELETE', null]];
            foreach ($requests as [$method, $body]) {
                $response = $this->send($method, "parts/{$orphan->ID}", $body);
                $this->assertStatus(404, $response);
                $errors = $this->decode($response)['errors'];
                $this->assertCount(1, $errors);
                $this->assertSame('not_found', $errors[0]['code']);
            }
            $this->assertSame('Ownerless', $this->storedPart($orphan->ID)->Title);
        }
    }

    public function testOwnerSourcedListLeavesOutRowWithoutOwnerForTheAdministrator(): void
    {
        $this->actAs('administrator');
        $this->createPart(true, true);
        OwnerSourcePart::create(['Title' => 'Ownerless', 'Allows' => true, 'OwnerID' => 0])->write();
        OwnerSourcePart::create(['Title' => 'Ownerless', 'Allows' => true, 'OwnerID' => 99999])->write();
        $response = $this->send('GET', 'parts', null, 'paged-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(['Part'], array_column($body['items'], 'Title'));
        $this->assertSame(1, $body['total']);
    }

    public function testPickerCandidatesLeaveOutPartWithoutOwner(): void
    {
        $this->createPart(true, true);
        OwnerSourcePart::create(['Title' => 'Ownerless', 'Allows' => true, 'OwnerID' => 0])->write();
        $picker = OwnerSourcePicker::create();
        $picker->write();
        $query = http_build_query(['context' => ['record' => "owner-source-test/pickers/{$picker->ID}", 'relation' => 'Part']]);
        $response = $this->send('GET', "parts?$query", null, 'candidate-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(['Part'], array_column($body['items'], 'Title'));
        $this->assertSame(1, $body['total']);
    }
}
