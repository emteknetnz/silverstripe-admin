<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\ThroughRelationsTest\ThroughMembership;
use SilverStripe\Admin\Tests\Api\ThroughRelationsTest\ThroughPlayer;
use SilverStripe\Admin\Tests\Api\ThroughRelationsTest\ThroughSponsor;
use SilverStripe\Admin\Tests\Api\ThroughRelationsTest\ThroughTeam;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;

class ThroughRelationsTest extends ApiTestCase
{
    protected static $extra_dataobjects = [
        ThroughTeam::class,
        ThroughPlayer::class,
        ThroughMembership::class,
        ThroughSponsor::class,
    ];

    private int $teamID = 0;

    private int $firstID = 0;

    private int $secondID = 0;

    private int $spareID = 0;

    private int $bankID = 0;

    private int $shopID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->merge(ResourceRegistry::class, 'served_classes', [
            [
                'class' => ThroughTeam::class,
                'module' => 'through-test',
                'name' => 'through-teams',
                'relations' => ['Players' => ['sort' => 'Sort']],
            ],
            ['class' => ThroughPlayer::class, 'module' => 'through-test', 'name' => 'through-players'],
            ['class' => ThroughSponsor::class, 'module' => 'through-test', 'name' => 'through-sponsors'],
        ]);
        $team = ThroughTeam::create(['Title' => 'Reds']);
        $team->write();
        $this->teamID = $team->ID;
        $first = ThroughPlayer::create(['Name' => 'First']);
        $first->write();
        $this->firstID = $first->ID;
        $second = ThroughPlayer::create(['Name' => 'Second']);
        $second->write();
        $this->secondID = $second->ID;
        $spare = ThroughPlayer::create(['Name' => 'Spare']);
        $spare->write();
        $this->spareID = $spare->ID;
        ThroughMembership::create(['TeamID' => $team->ID, 'PlayerID' => $first->ID, 'Role' => 'Forward', 'Sort' => 2])->write();
        ThroughMembership::create(['TeamID' => $team->ID, 'PlayerID' => $second->ID, 'Role' => 'Keeper', 'Sort' => 1])->write();
        $bank = ThroughSponsor::create(['Name' => 'Bank']);
        $bank->write();
        $this->bankID = $bank->ID;
        $shop = ThroughSponsor::create(['Name' => 'Shop']);
        $shop->write();
        $this->shopID = $shop->ID;
        $team->Sponsors()->add($bank, ['Amount' => 100]);
    }

    public function testThroughRelationListIsInJoinOrderWithJoinFields(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("through-test/through-teams/{$this->teamID}/players");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(2, $body['total'] ?? null);
        $this->assertSame([$this->secondID, $this->firstID], array_column($body['items'], 'ID'));
        $joinKeys = array_keys($body['items'][0]['join']);
        sort($joinKeys);
        $this->assertSame(['Role', 'Sort'], $joinKeys);
        $this->assertEquals(['Role' => 'Keeper', 'Sort' => 1], $body['items'][0]['join']);
        $this->assertEquals(['Role' => 'Forward', 'Sort' => 2], $body['items'][1]['join']);
        $this->assertSame('Second', $body['items'][0]['Name']);
    }

    public function testPutLinksThroughChildOnceAndRepeatChangesNothing(): void
    {
        $this->actAs('editor');
        $path = "through-test/through-teams/{$this->teamID}/players/{$this->spareID}";
        $first = $this->apiPut($path);
        $this->assertSame(204, $first->getStatusCode());
        $this->assertSame(1, $this->countMemberships($this->spareID));
        $second = $this->apiPut($path);
        $this->assertSame(204, $second->getStatusCode());
        $this->assertSame(1, $this->countMemberships($this->spareID));
        $this->assertSame(3, ThroughPlayer::get()->count());
    }

    public function testPatchOfLinkedChildChangesItsJoinRecord(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("through-test/through-teams/{$this->teamID}/players/{$this->firstID}", ['Role' => 'Captain']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->firstID, $body['ID'] ?? null);
        $this->assertSame('Captain', $body['join']['Role'] ?? null);
        $this->assertSame('Captain', $this->findMembership($this->firstID)->Role);
        $this->assertEquals(2, $this->findMembership($this->firstID)->Sort);
        $this->assertSame('Keeper', $this->findMembership($this->secondID)->Role);
    }

    public function testJoinBatchWithSortReordersTheLinks(): void
    {
        $this->actAs('editor');
        $path = "through-test/through-teams/{$this->teamID}/players";
        $response = $this->apiPatch($path, ['items' => [['ID' => $this->firstID, 'Sort' => 1]]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->firstID, $body['items'][0]['ID'] ?? null);
        $this->assertEquals(1, $body['items'][0]['join']['Sort'] ?? null);
        $this->assertEquals(1, $this->findMembership($this->firstID)->Sort);
        $this->assertEquals(2, $this->findMembership($this->secondID)->Sort);
        $list = $this->decode($this->apiGet($path));
        $this->assertSame([$this->firstID, $this->secondID], array_column($list['items'], 'ID'));
    }

    public function testJoinBatchItemWithFieldOfTheChildIsRefusedAndChangesNothing(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("through-test/through-teams/{$this->teamID}/players", ['items' => [['ID' => $this->firstID, 'Name' => 'Renamed']]]);
        $body = $this->decode($response);
        $this->assertSame(422, $response->getStatusCode());
        $this->assertSame('error', $body['status'] ?? null);
        $error = $body['errors'][0] ?? [];
        $this->assertSame(0, $error['index'] ?? null);
        $this->assertSame('field_not_writable', $error['code'] ?? null);
        $this->assertSame('Name', $error['field'] ?? null);
        $this->assertSame('First', ThroughPlayer::get()->byID($this->firstID)->Name);
        $this->assertSame('Forward', $this->findMembership($this->firstID)->Role);
    }

    public function testDeleteUnlinksThroughChildAndKeepsThePlayer(): void
    {
        $this->actAs('editor');
        $response = $this->apiDelete("through-test/through-teams/{$this->teamID}/players/{$this->firstID}");
        $this->assertSame(204, $response->getStatusCode());
        $this->assertSame(0, $this->countMemberships($this->firstID));
        $this->assertNotNull(ThroughPlayer::get()->byID($this->firstID));
        $this->assertSame(1, $this->countMemberships($this->secondID));
    }

    public function testDeleteOfChildThatIsNotLinkedIsNotFound(): void
    {
        $this->actAs('editor');
        $response = $this->apiDelete("through-test/through-teams/{$this->teamID}/players/{$this->spareID}");
        $this->assertApiError($response, 404, 'not_found');
        $this->assertNotNull(ThroughPlayer::get()->byID($this->spareID));
        $this->assertSame(2, ThroughMembership::get()->count());
    }

    public function testPlainManyManyListCarriesExtraFieldAsJoin(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("through-test/through-teams/{$this->teamID}/sponsors");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(1, $body['total'] ?? null);
        $this->assertSame($this->bankID, $body['items'][0]['ID'] ?? null);
        $this->assertSame(['Amount'], array_keys($body['items'][0]['join'] ?? []));
        $this->assertEquals(100, $body['items'][0]['join']['Amount']);
    }

    public function testPutLinksPlainManyManyChildWithJoinFieldsOnce(): void
    {
        $this->actAs('editor');
        $path = "through-test/through-teams/{$this->teamID}/sponsors/{$this->shopID}";
        $first = $this->apiPut($path, ['Amount' => 50]);
        $second = $this->apiPut($path);
        $this->assertSame(204, $first->getStatusCode());
        $this->assertSame(204, $second->getStatusCode());
        $team = ThroughTeam::get()->byID($this->teamID);
        $ids = $team->Sponsors()->column('ID');
        sort($ids);
        $expected = [$this->bankID, $this->shopID];
        sort($expected);
        $this->assertEquals($expected, $ids);
        $this->assertSame(1, $team->Sponsors()->filter('ID', $this->shopID)->count());
        $this->assertEquals(50, $this->readSponsorJoin($this->shopID)['Amount']);
    }

    public function testPatchChangesExtraFieldOfPlainManyManyChild(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("through-test/through-teams/{$this->teamID}/sponsors/{$this->bankID}", ['Amount' => 250]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->bankID, $body['ID'] ?? null);
        $this->assertEquals(250, $body['join']['Amount'] ?? null);
        $this->assertEquals(250, $this->readSponsorJoin($this->bankID)['Amount']);
    }

    public function testJoinBatchWritesExtraFieldOfPlainManyMany(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("through-test/through-teams/{$this->teamID}/sponsors", ['items' => [['ID' => $this->bankID, 'Amount' => 75]]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame($this->bankID, $body['items'][0]['ID'] ?? null);
        $this->assertEquals(75, $body['items'][0]['join']['Amount'] ?? null);
        $this->assertEquals(75, $this->readSponsorJoin($this->bankID)['Amount']);
    }

    public function testDeleteUnlinksPlainManyManyChildAndKeepsTheSponsor(): void
    {
        $this->actAs('editor');
        $response = $this->apiDelete("through-test/through-teams/{$this->teamID}/sponsors/{$this->bankID}");
        $this->assertSame(204, $response->getStatusCode());
        $this->assertNull($this->readSponsorJoin($this->bankID));
        $this->assertNotNull(ThroughSponsor::get()->byID($this->bankID));
    }

    public function testViewerCannotLink(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPut("through-test/through-teams/{$this->teamID}/players/{$this->spareID}");
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame(0, $this->countMemberships($this->spareID));
    }

    public function testRecordPatchOfParentStillAnswers(): void
    {
        $this->actAs('editor');
        $response = $this->apiPatch("through-test/through-teams/{$this->teamID}", ['Title' => 'Blues']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Blues', $body['Title'] ?? null);
        $this->assertSame('Blues', ThroughTeam::get()->byID($this->teamID)->Title);
        $this->assertSame(2, ThroughMembership::get()->count());
    }

    private function countMemberships(int $playerID): int
    {
        return ThroughMembership::get()->filter(['TeamID' => $this->teamID, 'PlayerID' => $playerID])->count();
    }

    private function findMembership(int $playerID): ?ThroughMembership
    {
        return ThroughMembership::get()->filter(['TeamID' => $this->teamID, 'PlayerID' => $playerID])->first();
    }

    private function readSponsorJoin(int $sponsorID): ?array
    {
        $team = ThroughTeam::get()->byID($this->teamID);
        if ($team->Sponsors()->byID($sponsorID) === null) {
            return null;
        }
        return $team->Sponsors()->getExtraData('Sponsors', $sponsorID);
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
