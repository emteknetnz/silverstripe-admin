<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\RelationBatchTest\BatchMembership;
use SilverStripe\Admin\Tests\Api\RelationBatchTest\BatchNote;
use SilverStripe\Admin\Tests\Api\RelationBatchTest\BatchParent;
use SilverStripe\Admin\Tests\Api\RelationBatchTest\BatchPlainNote;
use SilverStripe\Admin\Tests\Api\RelationBatchTest\BatchTag;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\Queries\SQLSelect;
use SilverStripe\Security\SecurityToken;

class RelationBatchTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        BatchParent::class,
        BatchNote::class,
        BatchPlainNote::class,
        BatchTag::class,
        BatchMembership::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $this->servedClasses());
    }

    private function servedClasses(): array
    {
        $module = 'relation-batch-test';
        return [
            [
                'class' => BatchParent::class,
                'module' => $module,
                'name' => 'parents',
                'relations' => ['Tags' => ['sort' => 'Sort']],
            ],
            ['class' => BatchNote::class, 'module' => $module, 'name' => 'notes', 'sort' => 'Sort'],
            ['class' => BatchPlainNote::class, 'module' => $module, 'name' => 'plain-notes'],
            ['class' => BatchTag::class, 'module' => $module, 'name' => 'tags'],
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

    private function batch(BatchParent $parent, string $segment, array $body): HTTPResponse
    {
        return $this->send('PATCH', "admin/api/relation-batch-test/parents/{$parent->ID}/$segment", $body, 'relation-batch-result');
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true);
    }

    private function errorsOf(int $status, HTTPResponse $response): array
    {
        $this->assertStatus($status, $response);
        return $this->decode($response)['errors'];
    }

    private function createParent(string $title = 'P'): BatchParent
    {
        $parent = BatchParent::create(['Title' => $title]);
        $parent->write();
        return $parent;
    }

    private function createNote(BatchParent $parent, string $title, int $sort = 0): BatchNote
    {
        $note = BatchNote::create(['Title' => $title, 'Sort' => $sort, 'ParentID' => $parent->ID]);
        $note->write();
        return $note;
    }

    private function createTag(string $title): BatchTag
    {
        $tag = BatchTag::create(['Title' => $title]);
        $tag->write();
        return $tag;
    }

    private function link(BatchParent $parent, BatchTag $tag, array $join): void
    {
        $parent->Tags()->add($tag, $join);
    }

    private function joinRows(BatchParent $parent): array
    {
        $component = DataObject::getSchema()->manyManyComponent(BatchParent::class, 'Tags');
        $query = SQLSelect::create('*', '"' . $component['join'] . '"', ['"' . $component['parentField'] . '" = ?' => $parent->ID]);
        $query->setOrderBy('"ID"');
        return iterator_to_array($query->execute(), false);
    }

    private function joinSorts(BatchParent $parent): array
    {
        $sorts = [];
        foreach ($this->joinRows($parent) as $row) {
            $sorts[BatchTag::get()->byID($row['BatchTagID'])->Title] = (int) $row['Sort'];
        }
        return $sorts;
    }

    private function snapshot(): array
    {
        $rows = [];
        foreach ([BatchNote::class, BatchPlainNote::class, BatchMembership::class, BatchTag::class] as $class) {
            $rows[$class] = DataObject::get($class)->sort('ID')->toNestedArray();
        }
        $component = DataObject::getSchema()->manyManyComponent(BatchParent::class, 'Tags');
        $query = SQLSelect::create('*', '"' . $component['join'] . '"');
        $query->setOrderBy('"ID"');
        $rows['join'] = iterator_to_array($query->execute(), false);
        return $rows;
    }

    private function noteSorts(BatchParent $parent): array
    {
        $sorts = [];
        foreach (BatchNote::get()->filter('ParentID', $parent->ID)->sort('Sort') as $note) {
            $sorts[$note->Title] = (int) $note->Sort;
        }
        return $sorts;
    }

    private function assertErrors(array $expected, array $errors): void
    {
        $this->assertSame($expected, array_map(function (array $error) {
            return array_intersect_key($error, array_flip(['code', 'index', 'id', 'field']));
        }, $errors));
    }

    public function testBatchOnAHasManyUpdatesAndCreatesAndAnswersInRequestOrder(): void
    {
        $parent = $this->createParent();
        $a = $this->createNote($parent, 'A', 1);
        $b = $this->createNote($parent, 'B', 2);
        $this->actAs('administrator');
        $response = $this->batch($parent, 'notes', ['items' => [
            ['ID' => $a->ID, 'Title' => 'A2'],
            ['Title' => 'New'],
            ['ID' => $b->ID, 'Title' => 'B2'],
        ]]);
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(['items'], array_keys($body));
        $this->assertCount(3, $body['items']);
        $new = BatchNote::get()->filter('Title', 'New')->first();
        $this->assertSame([(int) $a->ID, (int) $new->ID, (int) $b->ID], array_column($body['items'], 'ID'));
        $this->assertSame(['A2', 'New', 'B2'], array_column($body['items'], 'Title'));
        foreach ($body['items'] as $item) {
            $this->assertArrayHasKey('etag', $item['meta']);
            $this->assertArrayHasKey('schema', $item['links']);
        }
        $this->assertSame('A2', BatchNote::get()->byID($a->ID)->Title);
        $this->assertSame('B2', BatchNote::get()->byID($b->ID)->Title);
        $this->assertSame((string) $parent->ID, (string) $new->ParentID);
    }

    public static function provideBodyAndSizeRulesOfABatch(): array
    {
        return [
            'other key' => [
                'body' => ['items' => [['ID' => '{a}', 'Title' => 'A2']], 'Extra' => 1],
                'code' => 'field_not_writable',
                'field' => 'Extra',
            ],
            'empty' => ['body' => ['items' => []], 'code' => 'validation_failed', 'field' => 'items'],
            'missing' => ['body' => ['items' => null], 'code' => 'validation_failed', 'field' => 'items'],
            'not a list' => ['body' => ['items' => 'x'], 'code' => 'validation_failed', 'field' => 'items'],
            '101 items' => [
                'body' => ['items' => array_fill(0, 101, ['Title' => 'N'])],
                'code' => 'validation_failed',
                'field' => 'items',
            ],
            'ID twice' => [
                'body' => ['items' => [['ID' => '{a}', 'Title' => '1'], ['ID' => '{a}', 'Title' => '2']]],
                'code' => 'validation_failed',
                'field' => 'items',
            ],
        ];
    }

    #[DataProvider('provideBodyAndSizeRulesOfABatch')]
    public function testBodyAndSizeRulesOfABatch(array $body, string $code, string $field): void
    {
        $parent = $this->createParent();
        $a = $this->createNote($parent, 'A', 1);
        $json = str_replace('"{a}"', (string) $a->ID, json_encode($body));
        $before = $this->snapshot();
        $this->actAs('administrator');
        $errors = $this->errorsOf(422, $this->batch($parent, 'notes', json_decode($json, true)));
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        $this->assertSame($field, $errors[0]['field']);
        $this->assertArrayNotHasKey('index', $errors[0]);
        $this->assertSame($before, $this->snapshot());
    }

    public function testItemErrorsCarryIndexAndIdAndStatusIsForbiddenBeforeNotFoundBeforeUnprocessable(): void
    {
        $parent = $this->createParent();
        $other = $this->createParent('Q');
        $a = $this->createNote($parent, 'A');
        $locked = $this->createNote($parent, 'Locked L');
        $this->createNote($parent, 'Hidden H');
        $c = $this->createNote($other, 'C');
        $before = $this->snapshot();
        $this->actAs('administrator');
        $errors = $this->errorsOf(403, $this->batch($parent, 'notes', ['items' => [
            ['ID' => $locked->ID, 'Title' => 'x'],
            ['ID' => $c->ID, 'Title' => 'x'],
            ['ID' => $a->ID, 'Nope' => 1],
        ]]));
        $this->assertErrors([
            ['code' => 'forbidden', 'index' => 0, 'id' => (int) $locked->ID],
            ['code' => 'not_found', 'index' => 1, 'id' => (int) $c->ID],
            ['code' => 'field_not_writable', 'index' => 2, 'id' => (int) $a->ID, 'field' => 'Nope'],
        ], $errors);
        $this->assertSame($before, $this->snapshot());
        $errors = $this->errorsOf(404, $this->batch($parent, 'notes', ['items' => [
            ['ID' => $c->ID, 'Title' => 'x'],
            ['ID' => $a->ID, 'Nope' => 1],
        ]]));
        $this->assertErrors([
            ['code' => 'not_found', 'index' => 0, 'id' => (int) $c->ID],
            ['code' => 'field_not_writable', 'index' => 1, 'id' => (int) $a->ID, 'field' => 'Nope'],
        ], $errors);
        $this->assertSame($before, $this->snapshot());
        $errors = $this->errorsOf(422, $this->batch($parent, 'notes', ['items' => [['ID' => $a->ID, 'Nope' => 1]]]));
        $this->assertErrors([['code' => 'field_not_writable', 'index' => 0, 'id' => (int) $a->ID, 'field' => 'Nope']], $errors);
        $this->assertSame($before, $this->snapshot());
    }

    public function testNotFoundHasOneMessageForAMissingHiddenOrForeignRow(): void
    {
        $parent = $this->createParent();
        $other = $this->createParent('Q');
        $hidden = $this->createNote($parent, 'Hidden H');
        $c = $this->createNote($other, 'C');
        $missing = (int) BatchNote::get()->max('ID') + 100;
        $before = $this->snapshot();
        $this->actAs('administrator');
        $errors = $this->errorsOf(404, $this->batch($parent, 'notes', ['items' => [
            ['ID' => $missing, 'Title' => 'x'],
            ['ID' => $hidden->ID, 'Title' => 'x'],
            ['ID' => $c->ID, 'Title' => 'x'],
        ]]));
        $this->assertErrors([
            ['code' => 'not_found', 'index' => 0, 'id' => $missing],
            ['code' => 'not_found', 'index' => 1, 'id' => (int) $hidden->ID],
            ['code' => 'not_found', 'index' => 2, 'id' => (int) $c->ID],
        ], $errors);
        $this->assertCount(1, array_unique(array_column($errors, 'value')));
        $this->assertSame($before, $this->snapshot());
    }

    public static function provideItemIdThatIsNotAPositiveWholeNumber(): array
    {
        return [
            'zero' => ['id' => 0],
            'negative' => ['id' => -1],
            'fraction' => ['id' => 1.5],
            'text' => ['id' => 'abc'],
        ];
    }

    #[DataProvider('provideItemIdThatIsNotAPositiveWholeNumber')]
    public function testItemIdThatIsNotAPositiveWholeNumber(int|float|string $id): void
    {
        $parent = $this->createParent();
        $a = $this->createNote($parent, 'A');
        $before = $this->snapshot();
        $this->actAs('administrator');
        $errors = $this->errorsOf(422, $this->batch($parent, 'notes', ['items' => [
            ['ID' => $id, 'Title' => 'x'],
            ['ID' => $a->ID, 'Title' => 'A2'],
        ]]));
        $this->assertCount(1, $errors);
        $this->assertSame('validation_failed', $errors[0]['code']);
        $this->assertSame(0, $errors[0]['index']);
        $this->assertSame('ID', $errors[0]['field']);
        $this->assertArrayNotHasKey('id', $errors[0]);
        $this->assertSame($before, $this->snapshot());
    }

    public static function provideCreateItemFollowsTheRulesOfARelationCreate(): array
    {
        return [
            'foreign key' => [
                'item' => ['Title' => 'N', 'ParentID' => '{q}'],
                'status' => 422,
                'code' => 'field_not_writable',
                'field' => 'ParentID',
            ],
            'unserved class' => [
                'item' => ['ClassName' => BatchTag::class, 'Title' => 'N'],
                'status' => 422,
                'code' => 'class_not_served',
                'field' => 'ClassName',
            ],
        ];
    }

    #[DataProvider('provideCreateItemFollowsTheRulesOfARelationCreate')]
    public function testCreateItemFollowsTheRulesOfARelationCreate(array $item, int $status, string $code, string $field): void
    {
        $parent = $this->createParent();
        $other = $this->createParent('Q');
        $a = $this->createNote($parent, 'A');
        $before = $this->snapshot();
        if (($item['ParentID'] ?? null) === '{q}') {
            $item['ParentID'] = $other->ID;
        }
        $this->actAs('administrator');
        $errors = $this->errorsOf($status, $this->batch($parent, 'notes', ['items' => [['ID' => $a->ID, 'Title' => 'A2'], $item]]));
        $this->assertCount(1, $errors);
        $this->assertSame($code, $errors[0]['code']);
        $this->assertSame($field, $errors[0]['field']);
        $this->assertSame(1, $errors[0]['index']);
        $this->assertArrayNotHasKey('id', $errors[0]);
        $this->assertSame($before, $this->snapshot());
    }

    public function testValidationErrorsShowOnlyWhenNoItemFailedAnAccessCheck(): void
    {
        $parent = $this->createParent();
        $a = $this->createNote($parent, 'A');
        $b = $this->createNote($parent, 'B');
        $locked = $this->createNote($parent, 'Locked L');
        $before = $this->snapshot();
        $this->actAs('administrator');
        $errors = $this->errorsOf(403, $this->batch($parent, 'notes', ['items' => [
            ['ID' => $a->ID, 'Title' => 'Invalid'],
            ['ID' => $locked->ID, 'Title' => 'x'],
        ]]));
        $this->assertErrors([['code' => 'forbidden', 'index' => 1, 'id' => (int) $locked->ID]], $errors);
        $this->assertSame($before, $this->snapshot());
        $errors = $this->errorsOf(422, $this->batch($parent, 'notes', ['items' => [
            ['ID' => $a->ID, 'Title' => 'Invalid'],
            ['ID' => $b->ID, 'Title' => 'Invalid'],
        ]]));
        $this->assertErrors([
            ['code' => 'validation_failed', 'index' => 0, 'id' => (int) $a->ID, 'field' => 'Title'],
            ['code' => 'validation_failed', 'index' => 1, 'id' => (int) $b->ID, 'field' => 'Title'],
        ], $errors);
        $this->assertSame($before, $this->snapshot());
        $errors = $this->errorsOf(422, $this->batch($parent, 'notes', ['items' => [
            ['ID' => $a->ID, 'Title' => 'A2'],
            ['ID' => $b->ID, 'Title' => 'Invalid'],
        ]]));
        $this->assertErrors([['code' => 'validation_failed', 'index' => 1, 'id' => (int) $b->ID, 'field' => 'Title']], $errors);
        $this->assertSame($before, $this->snapshot());
    }

    public function testOneFailingItemChangesNothingCreatesIncluded(): void
    {
        $parent = $this->createParent();
        $a = $this->createNote($parent, 'A');
        $hidden = $this->createNote($parent, 'Hidden H');
        $before = $this->snapshot();
        $this->actAs('administrator');
        $errors = $this->errorsOf(404, $this->batch($parent, 'notes', ['items' => [
            ['ID' => $a->ID, 'Title' => 'A2'],
            ['Title' => 'New'],
            ['ID' => $hidden->ID, 'Title' => 'x'],
        ]]));
        $this->assertErrors([['code' => 'not_found', 'index' => 2, 'id' => (int) $hidden->ID]], $errors);
        $this->assertSame('A', BatchNote::get()->byID($a->ID)->Title);
        $this->assertSame(2, BatchNote::get()->count());
        $this->assertSame($before, $this->snapshot());
    }

    public function testBatchNeedsTheParentsFormToOfferTheRelationAsWritable(): void
    {
        $parent = $this->createParent();
        $a = $this->createNote($parent, 'A');
        $before = $this->snapshot();
        $this->actAs('editor');
        $errors = $this->errorsOf(403, $this->batch($parent, 'notes', ['items' => [['ID' => $a->ID, 'Title' => 'A2']]]));
        $this->assertCount(1, $errors);
        $this->assertSame('forbidden', $errors[0]['code']);
        $this->assertArrayNotHasKey('index', $errors[0]);
        $this->assertSame($before, $this->snapshot());
    }

    public static function provideSortInAHasManyBatchIsAFinalPosition(): array
    {
        return [
            'two moves' => [
                'items' => ['D' => 1, 'A' => 3],
                'expected' => ['D' => 1, 'B' => 2, 'A' => 3, 'C' => 4],
            ],
            'past the end' => [
                'items' => ['A' => 99],
                'expected' => ['B' => 1, 'C' => 2, 'D' => 3, 'A' => 4],
            ],
            'same place' => [
                'items' => ['B' => 2],
                'expected' => ['A' => 1, 'B' => 2, 'C' => 3, 'D' => 4],
            ],
        ];
    }

    #[DataProvider('provideSortInAHasManyBatchIsAFinalPosition')]
    public function testSortInAHasManyBatchIsAFinalPosition(array $items, array $expected): void
    {
        $parent = $this->createParent();
        $other = $this->createParent('Q');
        $notes = [];
        foreach (['A' => 1, 'B' => 2, 'C' => 3, 'D' => 4] as $title => $sort) {
            $notes[$title] = $this->createNote($parent, $title, $sort);
        }
        $this->createNote($other, 'E', 1);
        $body = [];
        foreach ($items as $title => $sort) {
            $body[] = ['ID' => $notes[$title]->ID, 'Sort' => $sort];
        }
        $this->actAs('administrator');
        $this->assertStatus(200, $this->batch($parent, 'notes', ['items' => $body]));
        $this->assertSame($expected, $this->noteSorts($parent));
        $this->assertSame(['E' => 1], $this->noteSorts($other));
    }

    public static function provideBadSortValuesInABatch(): array
    {
        return [
            'zero' => [
                'segment' => 'notes',
                'items' => [['Sort' => 0]],
                'code' => 'validation_failed',
                'indexes' => [0],
            ],
            'fraction' => [
                'segment' => 'notes',
                'items' => [['Sort' => 1.5]],
                'code' => 'validation_failed',
                'indexes' => [0],
            ],
            'text' => [
                'segment' => 'notes',
                'items' => [['Sort' => 'x']],
                'code' => 'validation_failed',
                'indexes' => [0],
            ],
            'shared position' => [
                'segment' => 'notes',
                'items' => [['Sort' => 1], ['Sort' => 1]],
                'code' => 'validation_failed',
                'indexes' => [0, 1],
            ],
            'no sort config' => [
                'segment' => 'plain-notes',
                'items' => [['Sort' => 1]],
                'code' => 'field_not_writable',
                'indexes' => [0],
            ],
        ];
    }

    #[DataProvider('provideBadSortValuesInABatch')]
    public function testBadSortValuesInABatch(string $segment, array $items, string $code, array $indexes): void
    {
        $parent = $this->createParent();
        $ids = [
            (int) $this->createNote($parent, 'A', 1)->ID,
            (int) $this->createNote($parent, 'B', 2)->ID,
        ];
        $plain = BatchPlainNote::create(['Title' => 'X', 'Sort' => 1, 'ParentID' => $parent->ID]);
        $plain->write();
        if ($segment === 'plain-notes') {
            $ids = [(int) $plain->ID];
        }
        foreach ($items as $position => $item) {
            $items[$position] = ['ID' => $ids[$position]] + $item;
        }
        $before = $this->snapshot();
        $this->actAs('administrator');
        $errors = $this->errorsOf(422, $this->batch($parent, $segment, ['items' => $items]));
        $this->assertNotEmpty($errors);
        foreach ($errors as $error) {
            $this->assertSame($code, $error['code']);
            $this->assertSame('Sort', $error['field']);
            $this->assertContains($error['index'], $indexes);
        }
        $this->assertSame($before, $this->snapshot());
    }

    public function testJoinBatchOnAManyManyWritesTheJoinFieldsOfEachLinkedChild(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $y = $this->createTag('Y');
        $this->link($parent, $x, ['Sort' => 1, 'Weight' => 5, 'Label' => 'x']);
        $this->link($parent, $y, ['Sort' => 2, 'Weight' => 7, 'Label' => 'y']);
        $this->actAs('administrator');
        $response = $this->batch($parent, 'tags', ['items' => [
            ['ID' => $y->ID, 'Label' => 'y2'],
            ['ID' => $x->ID, 'Weight' => 9],
        ]]);
        $this->assertStatus(200, $response);
        $items = $this->decode($response)['items'];
        $this->assertSame([(int) $y->ID, (int) $x->ID], array_column($items, 'ID'));
        $first = $items[0]['join'];
        $second = $items[1]['join'];
        ksort($first);
        ksort($second);
        $this->assertSame(['Label' => 'y2', 'Sort' => 2, 'Weight' => 7], $first);
        $this->assertSame(['Label' => 'x', 'Sort' => 1, 'Weight' => 9], $second);
        foreach ($items as $item) {
            $this->assertArrayHasKey('self', $item['links']);
            $this->assertArrayNotHasKey('schema', $item['links']);
        }
        $rows = [];
        foreach ($this->joinRows($parent) as $row) {
            $rows[(int) $row['BatchTagID']] = [$row['Label'], (int) $row['Sort'], (int) $row['Weight']];
        }
        $this->assertSame([(int) $x->ID => ['x', 1, 9], (int) $y->ID => ['y2', 2, 7]], $rows);
    }

    public function testJoinBatchItemRulesWithEveryItemTried(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $hidden = $this->createTag('Hidden H');
        $z = $this->createTag('Z');
        $this->link($parent, $x, ['Sort' => 1, 'Weight' => 5, 'Label' => 'x']);
        $this->link($parent, $hidden, ['Sort' => 2]);
        $before = $this->snapshot();
        $this->actAs('administrator');
        $errors = $this->errorsOf(422, $this->batch($parent, 'tags', ['items' => [['Weight' => 1]]]));
        $this->assertCount(1, $errors);
        $this->assertSame('validation_failed', $errors[0]['code']);
        $this->assertSame(0, $errors[0]['index']);
        $this->assertSame('ID', $errors[0]['field']);
        $this->assertArrayNotHasKey('id', $errors[0]);
        $this->assertSame($before, $this->snapshot());
        $errors = $this->errorsOf(422, $this->batch($parent, 'tags', ['items' => [['ID' => $x->ID, 'Title' => 'x']]]));
        $this->assertErrors([['code' => 'field_not_writable', 'index' => 0, 'id' => (int) $x->ID, 'field' => 'Title']], $errors);
        $this->assertSame($before, $this->snapshot());
        $errors = $this->errorsOf(404, $this->batch($parent, 'tags', ['items' => [
            ['ID' => $z->ID, 'Weight' => 1],
            ['ID' => $hidden->ID, 'Weight' => 1],
            ['ID' => $x->ID, 'Weight' => 'abc'],
        ]]));
        $this->assertErrors([
            ['code' => 'not_found', 'index' => 0, 'id' => (int) $z->ID],
            ['code' => 'not_found', 'index' => 1, 'id' => (int) $hidden->ID],
            ['code' => 'validation_failed', 'index' => 2, 'id' => (int) $x->ID, 'field' => 'Weight'],
        ], $errors);
        $this->assertSame($errors[0]['value'], $errors[1]['value']);
        $this->assertSame($before, $this->snapshot());
    }

    public function testJoinBatchOnAThroughRelationWritesTheJoinRecordWithItsValidation(): void
    {
        $parent = $this->createParent();
        $x = $this->createTag('X');
        $y = $this->createTag('Y');
        BatchMembership::create(['ParentID' => $parent->ID, 'TagID' => $x->ID, 'Role' => 'a'])->write();
        BatchMembership::create(['ParentID' => $parent->ID, 'TagID' => $y->ID, 'Role' => 'b'])->write();
        $before = $this->snapshot();
        $this->actAs('administrator');
        $errors = $this->errorsOf(422, $this->batch($parent, 'memberships', ['items' => [
            ['ID' => $x->ID, 'Role' => 'Invalid'],
            ['ID' => $y->ID, 'Role' => 'Invalid'],
        ]]));
        $this->assertErrors([
            ['code' => 'validation_failed', 'index' => 0, 'id' => (int) $x->ID, 'field' => 'Role'],
            ['code' => 'validation_failed', 'index' => 1, 'id' => (int) $y->ID, 'field' => 'Role'],
        ], $errors);
        $this->assertSame($before, $this->snapshot());
        $response = $this->batch($parent, 'memberships', ['items' => [['ID' => $x->ID, 'Role' => 'c']]]);
        $this->assertStatus(200, $response);
        $this->assertSame('c', $this->decode($response)['items'][0]['join']['Role']);
        $this->assertSame('c', BatchMembership::get()->filter('TagID', $x->ID)->first()->Role);
    }

    public function testSortInAJoinBatchIsAFinalPositionAmongTheLinkedChildren(): void
    {
        $parent = $this->createParent();
        $tags = [];
        foreach (['X' => 1, 'Y' => 2, 'Z' => 3] as $title => $sort) {
            $tags[$title] = $this->createTag($title);
            $this->link($parent, $tags[$title], ['Sort' => $sort, 'Weight' => 0, 'Label' => '']);
        }
        $this->actAs('administrator');
        $this->assertStatus(200, $this->batch($parent, 'tags', ['items' => [['ID' => $tags['Z']->ID, 'Sort' => 1]]]));
        $this->assertSame(['X' => 2, 'Y' => 3, 'Z' => 1], $this->joinSorts($parent));
    }
}
