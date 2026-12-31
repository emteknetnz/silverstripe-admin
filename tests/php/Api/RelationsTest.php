<?php

namespace SilverStripe\Admin\Tests\Api;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\RelationsTest\RelationClashParent;
use SilverStripe\Admin\Tests\Api\RelationsTest\RelationListHandler;
use SilverStripe\Admin\Tests\Api\RelationsTest\RelationMembership;
use SilverStripe\Admin\Tests\Api\RelationsTest\RelationNote;
use SilverStripe\Admin\Tests\Api\RelationsTest\RelationParent;
use SilverStripe\Admin\Tests\Api\RelationsTest\RelationTag;
use SilverStripe\Admin\Tests\Api\RelationsTest\RelationUploadHandler;
use SilverStripe\Admin\Tests\Api\RelationsTest\RelationVersionedNote;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\Queries\SQLSelect;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Versioned\Versioned;

class RelationsTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        RelationParent::class,
        RelationNote::class,
        RelationVersionedNote::class,
        RelationTag::class,
        RelationMembership::class,
        RelationClashParent::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $this->servedClasses());
    }

    private function servedClasses(): array
    {
        $module = 'relations-test';
        return [
            [
                'class' => RelationParent::class,
                'module' => $module,
                'name' => 'parents',
                'variants' => ['extra' => ['method' => 'getExtraFields']],
                'relations' => ['Tags' => ['sort' => 'Sort']],
            ],
            ['class' => RelationNote::class, 'module' => $module, 'name' => 'notes', 'sort' => 'Sort'],
            ['class' => RelationVersionedNote::class, 'module' => $module, 'name' => 'versioned-notes'],
            ['class' => RelationTag::class, 'module' => $module, 'name' => 'tags'],
        ];
    }

    private function send(
        string $method,
        string $url,
        array|object|string|null $body = null,
        string $schema = 'record',
        array $headers = []
    ): HTTPResponse {
        $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
        $headers = array_merge(['X-SecurityID' => 'jig-token'], $headers);
        return $this->apiRequest($method, $url, $schema, $body, $headers);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function assertSingleError(int $status, string $code, HTTPResponse $response, ?string $field = null): void
    {
        $this->assertStatus($status, $response);
        $errors = $this->decode($response)['errors'];
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        if ($field === null) {
            $this->assertArrayNotHasKey('field', $errors[0]);
        } else {
            $this->assertSame($field, $errors[0]['field']);
        }
    }

    private function createParent(): RelationParent
    {
        $parent = RelationParent::create(['Title' => 'Parent']);
        $parent->write();
        return $parent;
    }

    private function createTag(string $title): RelationTag
    {
        $tag = RelationTag::create(['Title' => $title]);
        $tag->write();
        return $tag;
    }

    private function createNote(RelationParent $parent, string $title, int $sort = 0): RelationNote
    {
        $note = RelationNote::create(['Title' => $title, 'Sort' => $sort, 'ParentID' => $parent->ID]);
        $note->write();
        return $note;
    }

    private function linkTag(RelationParent $parent, RelationTag $tag, array $join = []): void
    {
        $parent->Tags()->add($tag, $join);
    }

    private function url(RelationParent $parent, string $path = '', string $query = ''): string
    {
        return "admin/api/relations-test/parents/{$parent->ID}" . ($path === '' ? '' : "/$path") . $query;
    }

    private function joinRows(string $relation, RelationParent $parent): array
    {
        $component = DataObject::getSchema()->manyManyComponent(RelationParent::class, $relation);
        $query = SQLSelect::create('*', '"' . $component['join'] . '"', ['"' . $component['parentField'] . '" = ?' => $parent->ID]);
        return iterator_to_array($query->execute(), false);
    }

    private function sorted(array $values): array
    {
        ksort($values);
        return $values;
    }

    private function itemIDs(HTTPResponse $response): array
    {
        return array_column($this->decode($response)['items'], 'ID');
    }

    private function assertTagLinkedTo(RelationParent $parent, string $relation, array $tagIDs): void
    {
        $component = DataObject::getSchema()->manyManyComponent(RelationParent::class, $relation);
        $this->assertSame($tagIDs, array_map(intval(...), array_column($this->joinRows($relation, $parent), $component['childField'])));
    }

    private function queryCountOf(HTTPResponse $response): int
    {
        $id = $response->getHeader('X-Request-Id');
        foreach (Probe::collected() as $line) {
            if ($line['type'] === 'request' && ($line['rid'] ?? null) === $id) {
                return $line['queryCount'];
            }
        }
        $this->fail("No request line in the probe for request $id");
    }

    public function testManyManyListHoldsLinkedViewableChildrenWithTheirJoinFields(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $y = $this->createTag('Y');
        $hidden = $this->createTag('Hidden tag');
        $this->linkTag($parent, $x, ['Sort' => 2, 'Weight' => 5, 'Label' => 'x']);
        $this->linkTag($parent, $y, ['Sort' => 1, 'Weight' => 7, 'Label' => 'y']);
        $this->linkTag($parent, $hidden, ['Sort' => 3, 'Weight' => 0, 'Label' => 'h']);
        $this->actAs('administrator');
        $response = $this->apiGet($this->url($parent, 'tags'), 'paged-list');
        $this->assertStatus(200, $response);
        $this->assertStringContainsString('private', $response->getHeader('Cache-Control'));
        $body = $this->decode($response);
        $this->assertSame([(int) $y->ID, (int) $x->ID], array_column($body['items'], 'ID'));
        $this->assertSame(2, $body['total']);
        $this->assertArrayNotHasKey('can', $body);
        $this->assertSame(['Label' => 'y', 'Sort' => 1, 'Weight' => 7], $this->sorted($body['items'][0]['join']));
        $this->assertSame(['Label' => 'x', 'Sort' => 2, 'Weight' => 5], $this->sorted($body['items'][1]['join']));
    }

    public function testHasManyListFollowsTheSortOfTheChildEntryAndHasNoJoin(): void
    {
        $parent = $this->createParent();
        $other = $this->createParent();
        $a = $this->createNote($parent, 'A', 2);
        $b = $this->createNote($parent, 'B', 1);
        $this->createNote($other, 'C', 0);
        $this->actAs('administrator');
        $response = $this->apiGet($this->url($parent, 'notes'), 'paged-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame([(int) $b->ID, (int) $a->ID], array_column($body['items'], 'ID'));
        $this->assertSame(2, $body['total']);
        foreach ($body['items'] as $item) {
            $this->assertArrayNotHasKey('join', $item);
        }
    }

    public function testThroughListHoldsTheDbFieldsOfTheJoinClassAsJoin(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        RelationMembership::create(['ParentID' => $parent->ID, 'TagID' => $x->ID, 'Role' => 'Lead', 'Sort' => 1])->write();
        $this->actAs('administrator');
        $response = $this->apiGet($this->url($parent, 'memberships'), 'paged-list');
        $this->assertStatus(200, $response);
        $items = $this->decode($response)['items'];
        $this->assertCount(1, $items);
        $this->assertSame((int) $x->ID, $items[0]['ID']);
        $this->assertSame(['Role' => 'Lead', 'Sort' => 1], $this->sorted($items[0]['join']));
    }

    public static function provideSegmentIsTheConvertedRelationName(): array
    {
        return [
            'two word relation with a hyphen' => ['segment' => 'versioned-notes', 'status' => 200],
            'model spelling' => ['segment' => 'Tags', 'status' => 404],
            'has_one' => ['segment' => 'featured', 'status' => 404],
            'no such relation' => ['segment' => 'nothing', 'status' => 404],
        ];
    }

    #[DataProvider('provideSegmentIsTheConvertedRelationName')]
    public function testSegmentIsTheConvertedRelationName(string $segment, int $status): void
    {
        $parent = $this->createParent();
        $this->linkTag($parent, $this->createTag('X'));
        $this->actAs('administrator');
        $response = $this->send('GET', $this->url($parent, $segment), null, 'paged-list');
        if ($status === 404) {
            $this->assertSingleError(404, 'not_found', $response);
        } else {
            $this->assertStatus($status, $response);
        }
    }

    public function testRouteWordAfterARecordIsNeverARelation(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $parent->Archive()->add($x);
        $this->actAs('administrator');
        $this->assertSingleError(404, 'not_found', $this->send('GET', $this->url($parent, 'archive'), null, 'paged-list'));
        $this->assertSingleError(404, 'not_found', $this->send('PUT', $this->url($parent, "archive/{$x->ID}")));
        $this->assertCount(1, $this->joinRows('Archive', $parent));
    }

    public function testTwoRelationsOfOneEntryWithOneSegmentStopTheRegistry(): void
    {
        $entries = $this->servedClasses();
        $entries[] = ['class' => RelationClashParent::class, 'module' => 'relations-test', 'name' => 'clash-parents'];
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $entries);
        try {
            ResourceRegistry::singleton()->getServedClasses();
        } catch (LogicException $e) {
            foreach ([RelationClashParent::class, 'ABNotes', 'AbNotes', 'ab-notes'] as $part) {
                $this->assertStringContainsString($part, $e->getMessage());
            }
            return;
        }
        $this->fail('Expected a LogicException');
    }

    public function testRelationOfAnotherVariantFormIsForbiddenWithoutItAndServedWithIt(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $this->actAs('administrator');
        $this->assertSingleError(403, 'forbidden', $this->send('GET', $this->url($parent, 'others'), null, 'paged-list'));
        $this->assertSingleError(403, 'forbidden', $this->send('PUT', $this->url($parent, "others/{$x->ID}")));
        $this->assertSame([], $this->joinRows('Others', $parent));
        $response = $this->send('GET', $this->url($parent, 'others', '?variant=extra'), null, 'paged-list');
        $this->assertStatus(200, $response);
        $this->assertSame([], $this->itemIDs($response));
        $this->assertStatus(204, $this->send('PUT', $this->url($parent, "others/{$x->ID}", '?variant=extra')));
        $response = $this->send('GET', $this->url($parent, 'others', '?variant=extra'), null, 'paged-list');
        $this->assertStatus(200, $response);
        $this->assertSame([(int) $x->ID], $this->itemIDs($response));
    }

    public static function provideUnknownVariantIsInvalid(): array
    {
        return [
            'list' => ['method' => 'GET', 'target' => '', 'body' => null],
            'link' => ['method' => 'PUT', 'target' => '/{x}', 'body' => null],
            'join patch' => ['method' => 'PATCH', 'target' => '/{x}', 'body' => ['Weight' => 1]],
            'unlink' => ['method' => 'DELETE', 'target' => '/{x}', 'body' => null],
        ];
    }

    #[DataProvider('provideUnknownVariantIsInvalid')]
    public function testUnknownVariantIsInvalid(string $method, string $target, ?array $body): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $this->linkTag($parent, $x, ['Sort' => 1, 'Weight' => 5, 'Label' => 'x']);
        $before = $this->joinRows('Tags', $parent);
        $this->actAs('administrator');
        $response = $this->send($method, $this->url($parent, 'tags' . str_replace('{x}', (string) $x->ID, $target), '?variant=nope'), $body);
        $this->assertSingleError(400, 'invalid_variant', $response);
        $this->assertSame($before, $this->joinRows('Tags', $parent));
    }

    public function testUserWhoCanViewButNotEditTheParentReadsAndCannotWrite(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $z = $this->createTag('Z');
        $this->linkTag($parent, $x, ['Sort' => 1, 'Weight' => 5, 'Label' => 'x']);
        $note = $this->createNote($parent, 'N');
        $this->actAs('editor');
        $response = $this->send('GET', $this->url($parent, 'tags'), null, 'paged-list');
        $this->assertStatus(200, $response);
        $this->assertSame([(int) $x->ID], $this->itemIDs($response));
        $this->assertSingleError(403, 'forbidden', $this->send('PUT', $this->url($parent, "tags/{$z->ID}")));
        $this->assertSingleError(403, 'forbidden', $this->send('PATCH', $this->url($parent, "tags/{$x->ID}"), ['Weight' => 9], 'list-item'));
        $this->assertSingleError(403, 'forbidden', $this->send('DELETE', $this->url($parent, "tags/{$x->ID}")));
        $this->assertSingleError(403, 'forbidden', $this->send('DELETE', $this->url($parent, "notes/{$note->ID}")));
        $this->assertSame([(int) $x->ID], array_map(intval(...), array_column($this->joinRows('Tags', $parent), 'RelationTagID')));
        $this->assertSame(5, (int) $this->joinRows('Tags', $parent)[0]['Weight']);
        $this->assertNotNull(RelationNote::get()->byID($note->ID));
    }

    public function testLinkPutAddsOneJoinRowWithDefaultsAndARepeatChangesNothing(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $this->actAs('administrator');
        foreach ([1, 2] as $attempt) {
            $response = $this->send('PUT', $this->url($parent, "tags/{$x->ID}"));
            $this->assertStatus(204, $response);
            $this->assertSame('', (string) $response->getBody());
        }
        $rows = $this->joinRows('Tags', $parent);
        $this->assertCount(1, $rows);
        $this->assertSame((int) $x->ID, (int) $rows[0]['RelationTagID']);
        $this->assertSame(0, (int) $rows[0]['Weight']);
    }

    public function testLinkPutTakesJoinFieldsWithTheRulesOfAJoinPatch(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $z = $this->createTag('Z');
        $this->actAs('administrator');
        $this->assertStatus(204, $this->send('PUT', $this->url($parent, "tags/{$x->ID}"), ['Weight' => 7, 'Label' => 'Lead']));
        $rows = $this->joinRows('Tags', $parent);
        $this->assertCount(1, $rows);
        $this->assertSame(7, (int) $rows[0]['Weight']);
        $this->assertSame('Lead', $rows[0]['Label']);
        $this->assertSingleError(422, 'field_not_writable', $this->send('PUT', $this->url($parent, "tags/{$z->ID}"), ['Nope' => 1]), 'Nope');
        $this->assertCount(1, $this->joinRows('Tags', $parent));
    }

    public static function provideLinkNeedsAViewableServedChild(): array
    {
        return [
            'hidden tag' => ['child' => 'hidden'],
            'no such record' => ['child' => '999999'],
            'zero' => ['child' => '0'],
            'not a number' => ['child' => 'abc'],
            'record of another class' => ['child' => 'note'],
        ];
    }

    #[DataProvider('provideLinkNeedsAViewableServedChild')]
    public function testLinkNeedsAViewableServedChild(string $child): void
    {
        $parent = $this->createParent();
        $hidden = $this->createTag('Hidden tag');
        $other = $this->createParent();
        // Create notes until the ID of one is the ID of no tag, whatever the sequences hold
        do {
            $note = $this->createNote($other, 'N');
        } while (RelationTag::get()->byID($note->ID));
        $this->assertNull(RelationTag::get()->byID($note->ID));
        $id = match ($child) {
            'hidden' => (string) $hidden->ID,
            'note' => (string) $note->ID,
            default => $child,
        };
        $this->actAs('administrator');
        $this->assertSingleError(404, 'not_found', $this->send('PUT', $this->url($parent, "tags/$id")));
        $this->assertSame([], $this->joinRows('Tags', $parent));
    }

    public function testLinkingAHasManyChildMovesItsForeignKeyAndNeedsCanEditOnTheChild(): void
    {
        $parent = $this->createParent();
        $other = $this->createParent();
        $free = $this->createNote($other, 'Free');
        $locked = $this->createNote($other, 'Locked note');
        $this->actAs('administrator');
        $this->assertStatus(204, $this->send('PUT', $this->url($parent, "notes/{$free->ID}")));
        $this->assertSame((int) $parent->ID, (int) RelationNote::get()->byID($free->ID)->ParentID);
        $this->assertSingleError(403, 'forbidden', $this->send('PUT', $this->url($parent, "notes/{$locked->ID}")));
        $this->assertSame((int) $other->ID, (int) RelationNote::get()->byID($locked->ID)->ParentID);
    }

    public function testDeleteUnlinksAManyManyAndRemovesTheJoinRecordOfAThroughRelation(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $y = $this->createTag('Y');
        $this->linkTag($parent, $x);
        RelationMembership::create(['ParentID' => $parent->ID, 'TagID' => $y->ID, 'Role' => 'Lead'])->write();
        $this->actAs('administrator');
        $this->assertStatus(204, $this->send('DELETE', $this->url($parent, "tags/{$x->ID}")));
        $this->assertStatus(204, $this->send('DELETE', $this->url($parent, "memberships/{$y->ID}")));
        $this->assertSame([], $this->joinRows('Tags', $parent));
        $this->assertSame(0, RelationMembership::get()->filter('ParentID', $parent->ID)->count());
        $this->assertNotNull(RelationTag::get()->byID($x->ID));
        $this->assertNotNull(RelationTag::get()->byID($y->ID));
    }

    public function testDeleteOfAHasManyRowNeedsCanDeleteAndARefusalChangesNothing(): void
    {
        $parent = $this->createParent();
        $plain = $this->createNote($parent, 'Plain');
        $locked = $this->createNote($parent, 'Locked note');
        $this->actAs('administrator');
        $this->assertStatus(204, $this->send('DELETE', $this->url($parent, "notes/{$plain->ID}")));
        $this->assertNull(RelationNote::get()->byID($plain->ID));
        $this->assertSingleError(403, 'forbidden', $this->send('DELETE', $this->url($parent, "notes/{$locked->ID}")));
        $this->assertSame((int) $parent->ID, (int) RelationNote::get()->byID($locked->ID)->ParentID);
    }

    public function testVersionedHasManyRowIsDeletedFromTheDraftStageOnly(): void
    {
        $parent = $this->createParent();
        $note = RelationVersionedNote::create(['Title' => 'V', 'ParentID' => $parent->ID]);
        $note->write();
        $note->publishSingle();
        $this->actAs('administrator');
        $this->assertStatus(204, $this->send('DELETE', $this->url($parent, "versioned-notes/{$note->ID}")));
        $this->assertNull(Versioned::get_by_stage(RelationVersionedNote::class, Versioned::DRAFT)->byID($note->ID));
        $this->assertNotNull(Versioned::get_by_stage(RelationVersionedNote::class, Versioned::LIVE)->byID($note->ID));
    }

    public static function provideDeleteOfARecordOutsideTheRelationIsNotFound(): array
    {
        return [
            'many_many' => ['segment' => 'tags'],
            'has_many' => ['segment' => 'notes'],
        ];
    }

    #[DataProvider('provideDeleteOfARecordOutsideTheRelationIsNotFound')]
    public function testDeleteOfARecordOutsideTheRelationIsNotFound(string $segment): void
    {
        $parent = $this->createParent();
        $other = $this->createParent();
        $x = $this->createTag('X');
        $this->linkTag($other, $x);
        $note = $this->createNote($other, 'N');
        $this->actAs('administrator');
        $childID = $segment === 'tags' ? $x->ID : $note->ID;
        $this->assertSingleError(404, 'not_found', $this->send('DELETE', $this->url($parent, "$segment/$childID")));
        $this->assertTagLinkedTo($other, 'Tags', [(int) $x->ID]);
        $this->assertSame((int) $other->ID, (int) RelationNote::get()->byID($note->ID)->ParentID);
    }

    public function testJoinPatchWritesTheExtraFieldsAndAnswersTheChildListItem(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $this->linkTag($parent, $x, ['Sort' => 1, 'Weight' => 5, 'Label' => 'x']);
        $this->actAs('administrator');
        $response = $this->send('PATCH', $this->url($parent, "tags/{$x->ID}"), ['Weight' => 9, 'Label' => 'nine'], 'list-item');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame((int) $x->ID, $body['ID']);
        $this->assertSame("/admin/api/relations-test/tags/{$x->ID}", $body['links']['self']);
        $this->assertSame(['Label' => 'nine', 'Sort' => 1, 'Weight' => 9], $this->sorted($body['join']));
        $rows = $this->joinRows('Tags', $parent);
        $this->assertSame(9, (int) $rows[0]['Weight']);
        $this->assertSame('nine', $rows[0]['Label']);
    }

    public static function provideJoinPatchRefusalsChangeNothing(): array
    {
        return [
            'unknown key' => ['body' => ['Nope' => 1], 'code' => 'field_not_writable', 'field' => 'Nope'],
            'field of the child' => ['body' => ['Title' => 'Renamed'], 'code' => 'field_not_writable', 'field' => 'Title'],
            'array value' => ['body' => ['Label' => ['a']], 'code' => 'field_not_scalar', 'field' => 'Label'],
            'non-numeric integer' => ['body' => ['Weight' => 'heavy'], 'code' => 'validation_failed', 'field' => 'Weight'],
        ];
    }

    #[DataProvider('provideJoinPatchRefusalsChangeNothing')]
    public function testJoinPatchRefusalsChangeNothing(array $body, string $code, string $field): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $this->linkTag($parent, $x, ['Sort' => 1, 'Weight' => 5, 'Label' => 'x']);
        $this->actAs('administrator');
        $this->assertSingleError(422, $code, $this->send('PATCH', $this->url($parent, "tags/{$x->ID}"), $body, 'list-item'), $field);
        $rows = $this->joinRows('Tags', $parent);
        $this->assertSame(5, (int) $rows[0]['Weight']);
        $this->assertSame('x', $rows[0]['Label']);
        $this->assertSame('X', RelationTag::get()->byID($x->ID)->Title);
    }

    public function testJoinPatchOnAThroughRelationWritesTheJoinRecordWithItsOwnValidation(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        RelationMembership::create(['ParentID' => $parent->ID, 'TagID' => $x->ID, 'Role' => 'Lead', 'Sort' => 1])->write();
        $this->actAs('administrator');
        $response = $this->send('PATCH', $this->url($parent, "memberships/{$x->ID}"), ['Role' => 'Chair'], 'list-item');
        $this->assertStatus(200, $response);
        $this->assertSame(['Role' => 'Chair', 'Sort' => 1], $this->sorted($this->decode($response)['join']));
        $this->assertSame('Chair', RelationMembership::get()->filter('ParentID', $parent->ID)->first()->Role);
        $this->assertSingleError(422, 'validation_failed', $this->send('PATCH', $this->url($parent, "memberships/{$x->ID}"), ['Role' => 'Invalid'], 'list-item'), 'Role');
        $this->assertSame('Chair', RelationMembership::get()->filter('ParentID', $parent->ID)->first()->Role);
    }

    public function testJoinPatchOfAChildThatIsNotLinkedIsNotFound(): void
    {
        $parent = $this->createParent();
        $z = $this->createTag('Z');
        $this->actAs('administrator');
        $this->assertSingleError(404, 'not_found', $this->send('PATCH', $this->url($parent, "tags/{$z->ID}"), ['Weight' => 1], 'list-item'));
        $this->assertSame([], $this->joinRows('Tags', $parent));
    }

    public function testRelationWriteChecksIfMatchAgainstTheParentToken(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $this->actAs('administrator');
        $response = $this->send('GET', $this->url($parent));
        $this->assertStatus(200, $response);
        $etag = $response->getHeader('ETag');
        $stale = $this->send('PUT', $this->url($parent, "tags/{$x->ID}"), null, 'record', ['If-Match' => '"stale"']);
        $this->assertSingleError(412, 'edit_conflict', $stale);
        $this->assertSame($etag, $stale->getHeader('ETag'));
        $this->assertSame([], $this->joinRows('Tags', $parent));
        $this->assertStatus(204, $this->send('PUT', $this->url($parent, "tags/{$x->ID}"), null, 'record', ['If-Match' => $etag]));
        $this->assertCount(1, $this->joinRows('Tags', $parent));
    }

    public function testSubResourceNameWinsOverARelationOfTheSameSegment(): void
    {
        Config::modify()->set(ApiController::class, 'sub_resources', [['name' => 'tags', 'list' => RelationListHandler::class]]);
        $parent = $this->createParent();
        $this->linkTag($parent, $this->createTag('X'));
        $this->actAs('administrator');
        $response = $this->apiGet($this->url($parent, 'tags'), 'plain-list');
        $this->assertStatus(200, $response);
        $this->assertStringContainsString('private', $response->getHeader('Cache-Control'));
        $this->assertSame(['items' => [['from' => 'handler']]], $this->decode($response));
    }

    public function testUploadRoleWinsOverARelationOfTheSameSegment(): void
    {
        Config::modify()->set(ApiController::class, 'sub_resources', [['name' => 'tags', 'upload' => RelationUploadHandler::class]]);
        $parent = $this->createParent();
        $refused = RelationParent::create(['Title' => 'Refused']);
        $refused->write();
        $this->actAs('administrator');
        $response = $this->send('POST', $this->url($parent, 'tags'), ['Title' => 'X'], 'removed-record');
        $this->assertStatus(200, $response);
        $this->assertSame(['id' => (int) $parent->ID], $this->decode($response));
        $this->assertStringContainsString('no-store', $response->getHeader('Cache-Control'));
        $this->actAs('editor');
        $this->assertSingleError(403, 'forbidden', $this->send('POST', $this->url($parent, 'tags'), ['Title' => 'X']));
        $this->actAs('administrator');
        $this->assertSingleError(404, 'not_found', $this->send('POST', $this->url($refused, 'tags'), ['Title' => 'X']));
        $this->assertSame(0, RelationTag::get()->count());
    }

    private function addChildren(RelationParent $parent, string $segment, int $count): void
    {
        for ($index = 0; $index < $count; $index++) {
            if ($segment === 'tags') {
                $this->linkTag($parent, $this->createTag("Tag $index"), ['Sort' => $index, 'Weight' => $index, 'Label' => "l$index"]);
            } else {
                $this->createNote($parent, "Note $index", $index);
            }
        }
    }

    public static function provideQueryCountDoesNotGrowWithRows(): array
    {
        return [
            'many_many with join' => ['segment' => 'tags'],
            'has_many' => ['segment' => 'notes'],
        ];
    }

    #[DataProvider('provideQueryCountDoesNotGrowWithRows')]
    public function testQueryCountDoesNotGrowWithRows(string $segment): void
    {
        $parent = $this->createParent();
        $url = $this->url($parent, $segment);
        $this->addChildren($parent, $segment, 2);
        $this->actAs('administrator');
        $this->assertStatus(200, $this->apiGet($url, 'paged-list'));
        $small = $this->apiGet($url, 'paged-list');
        $this->assertStatus(200, $small);
        $this->addChildren($parent, $segment, 8);
        $large = $this->apiGet($url, 'paged-list');
        $this->assertStatus(200, $large);
        $this->assertCount(2, $this->decode($small)['items']);
        $this->assertCount(10, $this->decode($large)['items']);
        $this->assertGreaterThan(0, $this->queryCountOf($small));
        $this->assertSame($this->queryCountOf($small), $this->queryCountOf($large));
    }

    public function testRelationVersionedFollowsTheChildClass(): void
    {
        $parent = $this->createParent();
        $this->actAs('administrator');
        $response = $this->apiGet($this->url($parent, 'schema'), 'form-schema');
        $this->assertStatus(200, $response);
        $fields = [];
        $queue = $this->decode($response)['schema']['fields'];
        while ($queue) {
            $field = array_shift($queue);
            $fields[$field['name']] = $field;
            array_push($queue, ...($field['children'] ?? []));
        }
        $this->assertTrue($fields['VersionedNotes']['data']['relation']['versioned']);
        $this->assertFalse($fields['Notes']['data']['relation']['versioned']);
        $this->assertFalse($fields['Tags']['data']['relation']['versioned']);
    }
}
