<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Records\RecordResolver;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverContextRecord;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverExcludedRecord;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverFixtures;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverOwnedRecord;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverOwner;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverRecord;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverSecuredRecord;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverSecuredSingleton;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverSingleton;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverSubRecord;
use SilverStripe\Admin\Tests\Api\RecordResolverTest\ResolverVersionedRecord;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use SilverStripe\Versioned\Versioned;

class RecordResolverTest extends SapphireTest
{
    use ResolverFixtures;

    protected static $extra_dataobjects = RecordResolverTest::DATAOBJECTS;

    protected $usesDatabase = true;

    protected function setUp(): void
    {
        parent::setUp();
        $this->serveResolverClasses();
    }

    private function logInAsPlainUser(): Member
    {
        $member = Member::create(['Email' => 'plain@example.com']);
        $member->write();
        $this->logInAs($member);
        return $member;
    }

    private function resolve(string $resource, string $id, string $method = 'GET', array $getVars = []): ApiContext
    {
        $request = new HTTPRequest($method, 'admin/api/resolver-test/' . $resource . '/' . $id, $getVars);
        return RecordResolver::singleton()->resolveRecord($request, 'resolver-test', $resource, $id);
    }

    private function assertRefused(int $status, string $code, callable $action): ApiException
    {
        try {
            $action();
        } catch (ApiException $e) {
            $this->assertSame($status, $e->getResponse()->getStatusCode());
            $this->assertSame($code, json_decode($e->getResponse()->getBody(), true)['errors'][0]['code']);
            return $e;
        }
        $this->fail("Expected an ApiException $status $code");
    }

    private function createRecord(string $class, bool $visible): DataObject
    {
        $record = $class::create(['Title' => 'Record', 'Visible' => $visible]);
        $record->write();
        return $record;
    }

    public function testViewableRecordResolvesToContext(): void
    {
        $member = $this->logInAsPlainUser();
        $record = $this->createRecord(ResolverRecord::class, true);
        $context = $this->resolve('records', (string) $record->ID);
        $this->assertInstanceOf(ResolverRecord::class, $context->getRecord());
        $this->assertSame((string) $record->ID, (string) $context->getRecord()->ID);
        $this->assertSame('resolver-test/records', $context->getEntry()->getAddress());
        $this->assertSame((string) $member->ID, (string) $context->getMember()->ID);
        $this->assertFalse($context->isLive());
    }

    public static function provideInvalidIdIsNotFound(): array
    {
        return [
            'zero' => ['makeId' => fn (int $id) => '0'],
            'negative' => ['makeId' => fn (int $id) => '-' . $id],
            'leading zero' => ['makeId' => fn (int $id) => '0' . $id],
            'decimal' => ['makeId' => fn (int $id) => $id . '.0'],
            'letters' => ['makeId' => fn (int $id) => 'abc'],
            'trailing letters' => ['makeId' => fn (int $id) => $id . 'abc'],
            'leading space' => ['makeId' => fn (int $id) => ' ' . $id],
            'no such record' => ['makeId' => fn (int $id) => (string) ($id + 1000)],
        ];
    }

    #[DataProvider('provideInvalidIdIsNotFound')]
    public function testInvalidIdIsNotFound(callable $makeId): void
    {
        $this->logInAsPlainUser();
        $record = $this->createRecord(ResolverRecord::class, true);
        $id = $makeId((int) $record->ID);
        $this->assertRefused(404, 'not_found', fn () => $this->resolve('records', $id));
    }

    public function testHiddenRecordLooksLikeMissingRecord(): void
    {
        $this->logInAsPlainUser();
        $record = $this->createRecord(ResolverRecord::class, false);
        $hidden = $this->assertRefused(404, 'not_found', fn () => $this->resolve('records', (string) $record->ID));
        $missing = $this->assertRefused(404, 'not_found', fn () => $this->resolve('records', (string) ($record->ID + 1000)));
        $this->assertSame((string) $missing->getResponse()->getBody(), (string) $hidden->getResponse()->getBody());
    }

    public function testSectionCodeIsCheckedBeforeCanView(): void
    {
        $record = $this->createRecord(ResolverSecuredRecord::class, true);
        $this->logInAsPlainUser();
        $this->assertRefused(404, 'not_found', fn () => $this->resolve('secured-records', (string) $record->ID));
        $this->assertSame(0, ResolverSecuredRecord::$canViewCalls);
        ResolverSecuredRecord::$canViewCalls = 0;
        $this->logInWithPermission('CMS_ACCESS_CMSMain');
        $context = $this->resolve('secured-records', (string) $record->ID);
        $this->assertSame((string) $record->ID, (string) $context->getRecord()->ID);
        $this->assertGreaterThanOrEqual(1, ResolverSecuredRecord::$canViewCalls);
    }

    public static function provideOwnerDecidesCanView(): array
    {
        return [
            'open owner' => ['ownerState' => 'open', 'expectResolved' => true],
            'closed owner' => ['ownerState' => 'closed', 'expectResolved' => false],
            'no owner' => ['ownerState' => 'none', 'expectResolved' => false],
        ];
    }

    #[DataProvider('provideOwnerDecidesCanView')]
    public function testOwnerDecidesCanView(string $ownerState, bool $expectResolved): void
    {
        $this->logInAsPlainUser();
        $owned = ResolverOwnedRecord::create(['Title' => 'Owned']);
        if ($ownerState !== 'none') {
            $owner = ResolverOwner::create(['IsOpen' => $ownerState === 'open']);
            $owner->write();
            $owned->OwnerID = $owner->ID;
        }
        $owned->write();
        if (!$expectResolved) {
            $this->assertRefused(404, 'not_found', fn () => $this->resolve('owned-records', (string) $owned->ID));
            return;
        }
        $context = $this->resolve('owned-records', (string) $owned->ID);
        $this->assertInstanceOf(ResolverOwnedRecord::class, $context->getRecord());
        $this->assertSame((string) $owned->ID, (string) $context->getRecord()->ID);
    }

    public function testRecordBelongsToNearestListedAncestorEntryOnly(): void
    {
        $this->logInAsPlainUser();
        $sub = $this->createRecord(ResolverSubRecord::class, true);
        $excluded = $this->createRecord(ResolverExcludedRecord::class, true);
        $context = $this->resolve('records', (string) $sub->ID);
        $this->assertInstanceOf(ResolverSubRecord::class, $context->getRecord());
        $this->assertSame('resolver-test/records', $context->getEntry()->getAddress());
        $this->assertRefused(404, 'not_found', fn () => $this->resolve('records', (string) $excluded->ID));
        $context = $this->resolve('excluded-records', (string) $excluded->ID);
        $this->assertInstanceOf(ResolverExcludedRecord::class, $context->getRecord());
        $this->assertSame('resolver-test/excluded-records', $context->getEntry()->getAddress());
        $this->assertRefused(404, 'not_found', fn () => $this->resolve('excluded-records', (string) $sub->ID));
    }

    public function testUnknownAddressContextOnlyEntryAndNoUser(): void
    {
        $this->logInAsPlainUser();
        $record = $this->createRecord(ResolverRecord::class, true);
        $context = ResolverContextRecord::create(['Title' => 'Context']);
        $context->write();
        $this->assertRefused(404, 'not_found', function () {
            $request = new HTTPRequest('GET', 'admin/api/resolver-test/nope/1');
            RecordResolver::singleton()->resolveRecord($request, 'resolver-test', 'nope', '1');
        });
        $this->assertRefused(404, 'not_found', function () use ($record) {
            $request = new HTTPRequest('GET', 'admin/api/nope/records/' . $record->ID);
            RecordResolver::singleton()->resolveRecord($request, 'nope', 'records', (string) $record->ID);
        });
        $this->assertRefused(404, 'not_found', fn () => $this->resolve('context-records', (string) $context->ID));
        $this->logOut();
        $this->assertRefused(401, 'unauthenticated', fn () => $this->resolve('records', (string) $record->ID));
    }

    public function testSingletonAddress(): void
    {
        $singleton = ResolverSingleton::current();
        $this->logInWithPermission('CMS_ACCESS_CMSMain');
        $context = $this->resolve('singleton', '');
        $this->assertSame((string) $singleton->ID, (string) $context->getRecord()->ID);
        $this->assertRefused(404, 'not_found', fn () => $this->resolve('singleton', (string) $singleton->ID));
        $this->assertRefused(404, 'not_found', fn () => $this->resolve('singleton', '1'));
        $this->logInAsPlainUser();
        $this->assertRefused(403, 'forbidden', fn () => $this->resolve('singleton', ''));
    }

    public function testSingletonWithoutSectionCodeIsForbidden(): void
    {
        $singleton = ResolverSecuredSingleton::current();
        $this->logInAsPlainUser();
        $this->assertRefused(403, 'forbidden', fn () => $this->resolve('secured-singleton', ''));
        $this->logInWithPermission('CMS_ACCESS_CMSMain');
        $context = $this->resolve('secured-singleton', '');
        $this->assertSame((string) $singleton->ID, (string) $context->getRecord()->ID);
    }

    public static function provideResolverSetsTheStage(): array
    {
        return [
            'no stage' => ['stage' => null, 'presetStage' => 'Live', 'expectedStage' => 'Stage', 'expectedLive' => false],
            'Stage' => ['stage' => 'Stage', 'presetStage' => 'Live', 'expectedStage' => 'Stage', 'expectedLive' => false],
            'stage lower case' => ['stage' => 'stage', 'presetStage' => 'Live', 'expectedStage' => 'Stage', 'expectedLive' => false],
            'stage upper case' => ['stage' => 'STAGE', 'presetStage' => 'Live', 'expectedStage' => 'Stage', 'expectedLive' => false],
            'Live' => ['stage' => 'Live', 'presetStage' => 'Stage', 'expectedStage' => 'Live', 'expectedLive' => true],
            'live lower case' => ['stage' => 'live', 'presetStage' => 'Stage', 'expectedStage' => 'Live', 'expectedLive' => true],
            'live upper case' => ['stage' => 'LIVE', 'presetStage' => 'Stage', 'expectedStage' => 'Live', 'expectedLive' => true],
        ];
    }

    #[DataProvider('provideResolverSetsTheStage')]
    public function testResolverSetsTheStage(?string $stage, string $presetStage, string $expectedStage, bool $expectedLive): void
    {
        $this->logInAsPlainUser();
        $record = $this->createRecord(ResolverRecord::class, true);
        Versioned::set_stage($presetStage);
        $context = $this->resolve('records', (string) $record->ID, 'GET', $stage === null ? [] : ['stage' => $stage]);
        $this->assertSame($expectedStage, Versioned::get_stage());
        $this->assertSame($expectedLive, $context->isLive());
    }

    public static function provideInvalidStageIsBadRequest(): array
    {
        return [
            'draft' => ['stage' => 'draft'],
            'Published' => ['stage' => 'Published'],
            'Lives' => ['stage' => 'Lives'],
            'array' => ['stage' => ['Live']],
        ];
    }

    #[DataProvider('provideInvalidStageIsBadRequest')]
    public function testInvalidStageIsBadRequest(string|array $stage): void
    {
        $this->logInAsPlainUser();
        $record = $this->createRecord(ResolverRecord::class, true);
        $this->assertRefused(400, 'invalid_stage', fn () => $this->resolve('records', (string) $record->ID, 'GET', ['stage' => $stage]));
    }

    public static function provideWriteAcceptsDraftStageOnly(): array
    {
        return [
            'PATCH' => ['method' => 'PATCH'],
            'POST' => ['method' => 'POST'],
            'DELETE' => ['method' => 'DELETE'],
            'PUT' => ['method' => 'PUT'],
        ];
    }

    #[DataProvider('provideWriteAcceptsDraftStageOnly')]
    public function testWriteAcceptsDraftStageOnly(string $method): void
    {
        $this->logInAsPlainUser();
        $record = $this->createRecord(ResolverRecord::class, true);
        $id = (string) $record->ID;
        $this->assertRefused(400, 'invalid_stage', fn () => $this->resolve('records', $id, $method, ['stage' => 'Live']));
        $this->assertRefused(400, 'invalid_stage', fn () => $this->resolve('records', $id, $method, ['stage' => 'live']));
        foreach ([['stage' => 'Stage'], []] as $getVars) {
            Versioned::set_stage(Versioned::LIVE);
            $context = $this->resolve('records', $id, $method, $getVars);
            $this->assertFalse($context->isLive());
            $this->assertSame('Stage', Versioned::get_stage());
        }
    }

    public function testRecordIsLookedUpInTheChosenStage(): void
    {
        $this->logInAsPlainUser();
        $draftOnly = ResolverVersionedRecord::create(['Title' => 'Never published']);
        $draftOnly->write();
        $changed = ResolverVersionedRecord::create(['Title' => 'Live title']);
        $changed->write();
        $changed->publishSingle();
        $changed->Title = 'Draft title';
        $changed->write();
        $draftId = (string) $draftOnly->ID;
        $changedId = (string) $changed->ID;
        $context = $this->resolve('versioned-records', $draftId);
        $this->assertSame($draftId, (string) $context->getRecord()->ID);
        $this->assertRefused(404, 'not_found', fn () => $this->resolve('versioned-records', $draftId, 'GET', ['stage' => 'Live']));
        $this->assertSame('Draft title', $this->resolve('versioned-records', $changedId)->getRecord()->Title);
        $this->assertSame('Live title', $this->resolve('versioned-records', $changedId, 'GET', ['stage' => 'Live'])->getRecord()->Title);
    }

    public function testResolvedRequestNamesTheRecordClassInTheProbeSummary(): void
    {
        $this->logInAsPlainUser();
        $sub = $this->createRecord(ResolverSubRecord::class, true);
        $hidden = $this->createRecord(ResolverRecord::class, false);
        $path = 'admin/api/resolver-test/records/' . $sub->ID;
        Probe::beginRequest(new HTTPRequest('GET', $path));
        $this->resolve('records', (string) $sub->ID);
        Probe::endRequest(200);
        Probe::beginRequest(new HTTPRequest('GET', 'admin/api/resolver-test/records/' . $hidden->ID));
        try {
            $this->resolve('records', (string) $hidden->ID);
        } catch (ApiException) {
        }
        Probe::endRequest(404);
        $lines = array_values(array_filter(Probe::collected(), fn (array $line) => $line['type'] === 'request'));
        $this->assertCount(2, $lines);
        $this->assertSame([ResolverSubRecord::class], $lines[0]['notes']['class']);
        $this->assertArrayNotHasKey('class', (array) $lines[1]['notes']);
    }

    public static function provideIsID(): array
    {
        return [
            'one' => ['id' => 1, 'expected' => true],
            'forty two' => ['id' => 42, 'expected' => true],
            'string one' => ['id' => '1', 'expected' => true],
            'string forty two' => ['id' => '42', 'expected' => true],
            'zero' => ['id' => 0, 'expected' => false],
            'negative' => ['id' => -1, 'expected' => false],
            'string zero' => ['id' => '0', 'expected' => false],
            'leading zero' => ['id' => '01', 'expected' => false],
            'string negative' => ['id' => '-1', 'expected' => false],
            'string decimal' => ['id' => '1.0', 'expected' => false],
            'float one' => ['id' => 1.0, 'expected' => false],
            'float' => ['id' => 1.5, 'expected' => false],
            'leading space' => ['id' => ' 1', 'expected' => false],
            'trailing space' => ['id' => '1 ', 'expected' => false],
            'trailing letter' => ['id' => '1a', 'expected' => false],
            'empty string' => ['id' => '', 'expected' => false],
            'null' => ['id' => null, 'expected' => false],
            'true' => ['id' => true, 'expected' => false],
            'empty array' => ['id' => [], 'expected' => false],
        ];
    }

    #[DataProvider('provideIsID')]
    public function testIsID(mixed $id, bool $expected): void
    {
        $this->assertSame($expected, RecordResolver::isID($id));
    }
}
