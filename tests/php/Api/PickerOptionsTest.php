<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\PickerOptionsTest\PickerGroupRecord;
use SilverStripe\Admin\Tests\Api\PickerOptionsTest\PickerHiddenRecord;
use SilverStripe\Admin\Tests\Api\PickerOptionsTest\PickerRecord;
use SilverStripe\Admin\Tests\Api\PickerOptionsTest\PickerSingleton;
use SilverStripe\Admin\Tests\Api\PickerOptionsTest\PickerStranger;
use SilverStripe\Admin\Tests\Api\PickerOptionsTest\PickerSubRecord;
use SilverStripe\Admin\Tests\Api\PickerOptionsTest\PickerSubTarget;
use SilverStripe\Admin\Tests\Api\PickerOptionsTest\PickerTag;
use SilverStripe\Admin\Tests\Api\PickerOptionsTest\PickerTarget;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Group;

class PickerOptionsTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        PickerTarget::class,
        PickerSubTarget::class,
        PickerStranger::class,
        PickerTag::class,
        PickerRecord::class,
        PickerSubRecord::class,
        PickerHiddenRecord::class,
        PickerSingleton::class,
        PickerGroupRecord::class,
    ];

    private PickerRecord $open;

    protected function setUp(): void
    {
        parent::setUp();
        $module = 'picker-test';
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            [
                'class' => PickerRecord::class,
                'module' => $module,
                'name' => 'records',
                'variants' => ['settings' => ['method' => 'getSettingsFields']],
            ],
            ['class' => PickerTarget::class, 'module' => $module, 'name' => 'targets', 'list_fields' => ['Title']],
            ['class' => PickerStranger::class, 'module' => $module, 'name' => 'strangers'],
            [
                'class' => PickerTag::class,
                'module' => $module,
                'name' => 'tags',
                'context_only' => true,
                'list_fields' => ['Title'],
            ],
            [
                'class' => PickerSingleton::class,
                'module' => $module,
                'name' => 'singleton',
                'singleton' => true,
                'record_method' => 'current',
            ],
            ['class' => PickerGroupRecord::class, 'module' => $module, 'name' => 'group-records'],
            ['class' => Group::class, 'module' => 'picker-framework', 'name' => 'groups', 'list_fields' => ['Title']],
        ]);
        foreach (['Alpha' => true, 'Beta' => true, 'Delta' => true, 'Gamma' => false] as $title => $isActive) {
            PickerTarget::create(['Title' => $title, 'IsActive' => $isActive])->write();
        }
        PickerSubTarget::create(['Title' => 'Sub One', 'IsActive' => false])->write();
        PickerStranger::create(['Title' => 'Stranger One'])->write();
        foreach (['Red' => true, 'Blue' => true, 'Grey' => false] as $title => $isActive) {
            PickerTag::create(['Title' => $title, 'IsActive' => $isActive])->write();
        }
        $this->open = $this->createRecord('Open');
    }

    private function createRecord(string $title): PickerRecord
    {
        $record = PickerRecord::create(['Title' => $title]);
        $record->write();
        return $record;
    }

    private function createGroups(): void
    {
        foreach (['Picker One', 'Picker Two', 'Outside Group'] as $title) {
            Group::create(['Title' => $title])->write();
        }
    }

    private function idOfTitle(string $title): int
    {
        foreach ([PickerTarget::class, PickerStranger::class, PickerTag::class, Group::class] as $class) {
            $record = $class::get()->filter('Title', $title)->first();
            if ($record) {
                return (int) $record->ID;
            }
        }
        $this->fail("No fixture record is titled $title");
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function recordAddress(PickerRecord $record): string
    {
        return "picker-test/records/{$record->ID}";
    }

    private function candidateUrl(string $resource, array $query): string
    {
        $module = $resource === 'groups' ? 'picker-framework' : 'picker-test';
        return "admin/api/$module/$resource?" . http_build_query($query);
    }

    private function readCandidates(string $resource, array $query): HTTPResponse
    {
        return $this->apiGet($this->candidateUrl($resource, $query), 'candidate-list');
    }

    private function readOpenCandidates(string $resource, string $relation, array $extra = []): HTTPResponse
    {
        $context = array_merge(['record' => $this->recordAddress($this->open), 'relation' => $relation], $extra);
        return $this->readCandidates($resource, ['context' => $context]);
    }

    private function fillPlaceholders(array $values, array $replacements): array
    {
        array_walk_recursive($values, function (&$value) use ($replacements) {
            $value = is_string($value) ? strtr($value, $replacements) : $value;
        });
        return $values;
    }

    private function assertCandidates(array $titles, HTTPResponse $response): void
    {
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $keys = array_keys($body);
        sort($keys);
        $this->assertSame(['items', 'limit', 'offset', 'total'], $keys);
        $found = [];
        foreach ($body['items'] as $item) {
            $itemKeys = array_keys($item);
            sort($itemKeys);
            $this->assertSame(['ID', 'Title'], $itemKeys);
            $this->assertIsInt($item['ID']);
            $this->assertSame($this->idOfTitle($item['Title']), $item['ID']);
            $found[] = $item['Title'];
        }
        sort($found);
        sort($titles);
        $this->assertSame($titles, $found);
        $this->assertSame(count($titles), $body['total']);
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response): void
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
    }

    private function assertCandidatesOrError(int $status, ?string $code, array $titles, HTTPResponse $response): void
    {
        if ($code === null) {
            $this->assertCandidates($titles, $response);
            return;
        }
        $this->assertSingleError($status, $code, $response);
    }

    public function testHasOnePickerReadsTheCandidatesOfTheRecordsForm(): void
    {
        $this->actAs('editor');
        $this->assertCandidates(['Alpha', 'Beta', 'Delta'], $this->readOpenCandidates('targets', 'Other'));
    }

    public static function provideRelationIsFoundAsFooOrFooID(): array
    {
        return [
            'name of a dropdown' => [
                'relation' => 'Other',
                'titles' => ['Alpha', 'Beta', 'Delta'],
            ],
            'name with ID suffix of a dropdown' => [
                'relation' => 'OtherID',
                'titles' => ['Alpha', 'Beta', 'Delta'],
            ],
            'name of a field with its own source' => [
                'relation' => 'Chosen',
                'titles' => ['Beta', 'Gamma'],
            ],
            'name with ID suffix of a field with its own source' => [
                'relation' => 'ChosenID',
                'titles' => ['Beta', 'Gamma'],
            ],
        ];
    }

    #[DataProvider('provideRelationIsFoundAsFooOrFooID')]
    public function testRelationIsFoundAsFooOrFooID(string $relation, array $titles): void
    {
        $this->actAs('editor');
        $this->assertCandidates($titles, $this->readOpenCandidates('targets', $relation));
    }

    public function testContextOnlyTargetAnswersAListWithAContext(): void
    {
        $this->actAs('editor');
        $this->assertCandidates(['Red', 'Blue'], $this->readOpenCandidates('tags', 'Tags'));
        $this->assertSingleError(404, 'not_found', $this->apiGet('admin/api/picker-test/tags', 'paged-list'));
    }

    public function testWithoutAContextTheListIsFilteredWithCanViewOfTheClass(): void
    {
        $this->actAs('editor');
        $this->assertSingleError(403, 'forbidden', $this->apiGet('admin/api/picker-test/targets', 'paged-list'));
        $this->actAs('administrator');
        $response = $this->apiGet('admin/api/picker-test/targets', 'paged-list');
        $this->assertStatus(200, $response);
        $this->assertSame(5, $this->decode($response)['total']);
    }

    public function testQueryFilterAndPagingKeepTheirListMeaning(): void
    {
        $this->actAs('editor');
        $context = ['record' => $this->recordAddress($this->open), 'relation' => 'Other'];
        $this->assertCandidates(['Alpha'], $this->readCandidates('targets', ['context' => $context, 'q' => 'alp']));
        $this->assertCandidates(['Beta'], $this->readCandidates('targets', ['context' => $context, 'filter' => ['Title' => 'Beta']]));
        $first = $this->decode($this->readCandidates('targets', ['context' => $context, 'limit' => 2, 'offset' => 0]));
        $second = $this->decode($this->readCandidates('targets', ['context' => $context, 'limit' => 2, 'offset' => 2]));
        $this->assertCount(2, $first['items']);
        $this->assertSame(3, $first['total']);
        $this->assertSame(2, $first['limit']);
        $this->assertSame(0, $first['offset']);
        $this->assertCount(1, $second['items']);
        $this->assertSame(3, $second['total']);
        $this->assertSame(2, $second['limit']);
        $this->assertSame(2, $second['offset']);
        $titles = array_column(array_merge($first['items'], $second['items']), 'Title');
        sort($titles);
        $this->assertSame(['Alpha', 'Beta', 'Delta'], $titles);
    }

    public static function provideBadPagingAndFilterAreRefusedAsAListRefusesThem(): array
    {
        return [
            'limit of zero' => [
                'query' => ['limit' => 0],
                'code' => 'invalid_paging',
            ],
            'limit over the maximum' => [
                'query' => ['limit' => 101],
                'code' => 'invalid_paging',
            ],
            'filter on an unknown field' => [
                'query' => ['filter' => ['Nope' => 1]],
                'code' => 'invalid_filter',
            ],
        ];
    }

    #[DataProvider('provideBadPagingAndFilterAreRefusedAsAListRefusesThem')]
    public function testBadPagingAndFilterAreRefusedAsAListRefusesThem(array $query, string $code): void
    {
        $this->actAs('editor');
        $context = ['record' => $this->recordAddress($this->open), 'relation' => 'Stranger'];
        $this->assertSingleError(400, $code, $this->readCandidates('strangers', array_merge(['context' => $context], $query)));
    }

    public function testModelSuppliesTheCandidatesOfARelationInsteadOfTheForm(): void
    {
        $this->actAs('editor');
        $this->assertCandidates(['Gamma'], $this->readOpenCandidates('targets', 'Featured'));
        $this->assertCandidates(['Alpha', 'Beta', 'Delta'], $this->readOpenCandidates('targets', 'Other'));
    }

    public function testTreeDropdownFieldReadsItsSourceWithItsFilterFunction(): void
    {
        $this->createGroups();
        $record = PickerGroupRecord::create(['Title' => 'Open']);
        $record->write();
        $this->actAs('editor');
        $response = $this->readCandidates('groups', ['context' => ['record' => "picker-test/group-records/{$record->ID}", 'relation' => 'Group']]);
        $this->assertCandidates(['Picker One', 'Picker Two'], $response);
    }

    public function testSingletonContextRecordHasNoID(): void
    {
        PickerSingleton::current();
        $this->actAs('editor');
        $response = $this->readCandidates('targets', ['context' => ['record' => 'picker-test/singleton', 'relation' => 'Other']]);
        $this->assertCandidates(['Alpha', 'Beta', 'Delta'], $response);
    }

    public static function provideContextRecordAccess(): array
    {
        return [
            'user without permissions on a record' => [
                'role' => 'no-permissions',
                'record' => '{open}',
                'status' => 404,
                'code' => 'not_found',
            ],
            'record the editor cannot view' => [
                'role' => 'editor',
                'record' => '{hidden}',
                'status' => 404,
                'code' => 'not_found',
            ],
            'viewer of a record that cannot be edited' => [
                'role' => 'viewer',
                'record' => '{open}',
                'status' => 403,
                'code' => 'forbidden',
            ],
            'user without permissions on a singleton' => [
                'role' => 'no-permissions',
                'record' => 'picker-test/singleton',
                'status' => 403,
                'code' => 'forbidden',
            ],
            'viewer of a singleton that cannot be edited' => [
                'role' => 'viewer',
                'record' => 'picker-test/singleton',
                'status' => 403,
                'code' => 'forbidden',
            ],
        ];
    }

    #[DataProvider('provideContextRecordAccess')]
    public function testContextRecordAccess(string $role, string $record, int $status, string $code): void
    {
        PickerSingleton::current();
        $hidden = $this->createRecord('Hidden');
        $record = strtr($record, ['{open}' => $this->recordAddress($this->open), '{hidden}' => $this->recordAddress($hidden)]);
        $this->actAs($role);
        $this->assertSingleError($status, $code, $this->readCandidates('strangers', ['context' => ['record' => $record, 'relation' => 'Stranger']]));
    }

    public static function provideAddressThatIsNotARecordIsNotFound(): array
    {
        return [
            'singleton with an ID' => ['record' => 'picker-test/singleton/{singleton}'],
            'ID of no record' => ['record' => 'picker-test/records/999999'],
            'ID that is not a number' => ['record' => 'picker-test/records/abc'],
            'resource that is not served' => ['record' => 'picker-test/nope/1'],
            'module that is not served' => ['record' => 'nope/records/1'],
        ];
    }

    #[DataProvider('provideAddressThatIsNotARecordIsNotFound')]
    public function testAddressThatIsNotARecordIsNotFound(string $record): void
    {
        $record = strtr($record, ['{singleton}' => (string) PickerSingleton::current()->ID]);
        $this->actAs('editor');
        $this->assertSingleError(404, 'not_found', $this->readCandidates('strangers', ['context' => ['record' => $record, 'relation' => 'Stranger']]));
    }

    public static function provideMalformedContextIsRefused(): array
    {
        return [
            'context that is not a group' => [
                'query' => ['context' => 'x'],
                'code' => 'invalid_filter',
            ],
            'no record' => [
                'query' => ['context' => ['relation' => 'Stranger']],
                'code' => 'invalid_filter',
            ],
            'no relation' => [
                'query' => ['context' => ['record' => 'picker-test/records/{open}']],
                'code' => 'invalid_filter',
            ],
            'record resource with no ID' => [
                'query' => ['context' => ['record' => 'picker-test/records', 'relation' => 'Stranger']],
                'code' => 'invalid_filter',
            ],
            'record with a module only' => [
                'query' => ['context' => ['record' => 'picker-test', 'relation' => 'Stranger']],
                'code' => 'invalid_filter',
            ],
            'record with a segment too many' => [
                'query' => ['context' => ['record' => 'picker-test/records/{open}/x', 'relation' => 'Stranger']],
                'code' => 'invalid_filter',
            ],
            'relation that is a list' => [
                'query' => ['context' => ['record' => 'picker-test/records/{open}', 'relation' => ['Stranger']]],
                'code' => 'invalid_filter',
            ],
            'variant that is unknown' => [
                'query' => ['context' => ['record' => 'picker-test/records/{open}', 'relation' => 'Stranger', 'variant' => 'nope']],
                'code' => 'invalid_variant',
            ],
        ];
    }

    #[DataProvider('provideMalformedContextIsRefused')]
    public function testMalformedContextIsRefused(array $query, string $code): void
    {
        $this->actAs('editor');
        $query = $this->fillPlaceholders($query, ['{open}' => (string) $this->open->ID]);
        $this->assertSingleError(400, $code, $this->readCandidates('strangers', $query));
    }

    public static function provideRelationThatIsNotServedByTheListIsNotAllowed(): array
    {
        return [
            'relation the record does not have' => [
                'resource' => 'targets',
                'relation' => 'Nope',
            ],
            'field that is not a relation' => [
                'resource' => 'targets',
                'relation' => 'Title',
            ],
            'relation to a class the list does not serve' => [
                'resource' => 'targets',
                'relation' => 'Stranger',
            ],
            'relation to a class served by another list' => [
                'resource' => 'strangers',
                'relation' => 'Other',
            ],
        ];
    }

    #[DataProvider('provideRelationThatIsNotServedByTheListIsNotAllowed')]
    public function testRelationThatIsNotServedByTheListIsNotAllowed(string $resource, string $relation): void
    {
        $this->actAs('editor');
        $this->assertSingleError(422, 'value_not_allowed', $this->readOpenCandidates($resource, $relation));
    }

    public function testRelationToASubclassOfTheEntryClassIsServed(): void
    {
        $this->actAs('editor');
        $this->assertCandidates(['Sub One'], $this->readOpenCandidates('targets', 'Special'));
    }

    public static function provideFieldThatOffersNoCandidatesIsForbidden(): array
    {
        return [
            'field the form lacks' => ['relation' => 'Hidden'],
            'field shown read-only' => ['relation' => 'Locked'],
            'field shown disabled' => ['relation' => 'Blocked'],
            'field with no source' => ['relation' => 'Plain'],
            'field of another variant' => ['relation' => 'Sponsor'],
        ];
    }

    #[DataProvider('provideFieldThatOffersNoCandidatesIsForbidden')]
    public function testFieldThatOffersNoCandidatesIsForbidden(string $relation): void
    {
        $this->actAs('administrator');
        $this->assertSingleError(403, 'forbidden', $this->readOpenCandidates('targets', $relation));
    }

    public function testVariantChoosesTheForm(): void
    {
        $this->actAs('editor');
        $this->assertCandidates(['Alpha', 'Beta', 'Delta', 'Gamma', 'Sub One'], $this->readOpenCandidates('targets', 'Sponsor', ['variant' => 'settings']));
        $this->assertSingleError(403, 'forbidden', $this->readOpenCandidates('targets', 'Other', ['variant' => 'settings']));
    }

    public static function provideNewRecordNamesItsFormByClass(): array
    {
        return [
            'editor with the served class' => [
                'role' => 'editor',
                'class' => PickerRecord::class,
                'status' => 200,
                'code' => null,
                'titles' => ['Stranger One'],
            ],
            'editor with a class whose form lacks the field' => [
                'role' => 'editor',
                'class' => PickerSubRecord::class,
                'status' => 403,
                'code' => 'forbidden',
                'titles' => [],
            ],
            'editor with no class where two are creatable' => [
                'role' => 'editor',
                'class' => null,
                'status' => 422,
                'code' => 'class_not_served',
                'titles' => [],
            ],
            'editor with a class that is not served' => [
                'role' => 'editor',
                'class' => PickerTarget::class,
                'status' => 422,
                'code' => 'class_not_served',
                'titles' => [],
            ],
            'editor with a class that is not creatable' => [
                'role' => 'editor',
                'class' => PickerHiddenRecord::class,
                'status' => 422,
                'code' => 'class_not_allowed',
                'titles' => [],
            ],
            'viewer who cannot create' => [
                'role' => 'viewer',
                'class' => PickerRecord::class,
                'status' => 403,
                'code' => 'forbidden',
                'titles' => [],
            ],
        ];
    }

    #[DataProvider('provideNewRecordNamesItsFormByClass')]
    public function testNewRecordNamesItsFormByClass(string $role, ?string $class, int $status, ?string $code, array $titles): void
    {
        $this->actAs($role);
        $context = ['record' => 'picker-test/records/new', 'relation' => 'Stranger'];
        if ($class !== null) {
            $context['class'] = $class;
        }
        $this->assertCandidatesOrError($status, $code, $titles, $this->readCandidates('strangers', ['context' => $context]));
    }

    public function testNewRecordOfAResourceWithOneCreatableClassTakesNoClass(): void
    {
        $this->createGroups();
        $this->actAs('editor');
        $response = $this->readCandidates('groups', ['context' => ['record' => 'picker-test/group-records/new', 'relation' => 'Group']]);
        $this->assertCandidates(['Picker One', 'Picker Two'], $response);
    }

    public static function provideParentReachesCanCreate(): array
    {
        return [
            'parent that forbids a child' => [
                'parent' => '{closed}',
                'status' => 403,
                'code' => 'forbidden',
                'titles' => [],
            ],
            'parent that allows a child' => [
                'parent' => '{open}',
                'status' => 200,
                'code' => null,
                'titles' => ['Stranger One'],
            ],
            'parent of zero' => [
                'parent' => '0',
                'status' => 200,
                'code' => null,
                'titles' => ['Stranger One'],
            ],
            'parent the user cannot view' => [
                'parent' => '{hidden}',
                'status' => 404,
                'code' => 'not_found',
                'titles' => [],
            ],
            'parent that does not exist' => [
                'parent' => '999999',
                'status' => 404,
                'code' => 'not_found',
                'titles' => [],
            ],
            'parent that is not a number' => [
                'parent' => 'abc',
                'status' => 400,
                'code' => 'invalid_filter',
                'titles' => [],
            ],
        ];
    }

    #[DataProvider('provideParentReachesCanCreate')]
    public function testParentReachesCanCreate(string $parent, int $status, ?string $code, array $titles): void
    {
        $replacements = [
            '{closed}' => (string) $this->createRecord('Closed')->ID,
            '{open}' => (string) $this->open->ID,
            '{hidden}' => (string) $this->createRecord('Hidden')->ID,
        ];
        $this->actAs('editor');
        $context = [
            'record' => 'picker-test/records/new',
            'class' => PickerRecord::class,
            'relation' => 'Stranger',
            'parent' => strtr($parent, $replacements),
        ];
        $this->assertCandidatesOrError($status, $code, $titles, $this->readCandidates('strangers', ['context' => $context]));
    }

    public function testEmptySelectSourceGivesAnEmptyAnswer(): void
    {
        foreach (PickerTag::get() as $tag) {
            $tag->IsActive = false;
            $tag->write();
        }
        $this->actAs('editor');
        $response = $this->readOpenCandidates('tags', 'Tags');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame([], $body['items']);
        $this->assertSame(0, $body['total']);
        $this->assertSame(20, $body['limit']);
        $this->assertSame(0, $body['offset']);
    }
}
