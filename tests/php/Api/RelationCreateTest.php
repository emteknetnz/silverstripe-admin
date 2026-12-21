<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\RelationCreateTest\CreateExcludedItem;
use SilverStripe\Admin\Tests\Api\RelationCreateTest\CreateHiddenItem;
use SilverStripe\Admin\Tests\Api\RelationCreateTest\CreateItem;
use SilverStripe\Admin\Tests\Api\RelationCreateTest\CreateNote;
use SilverStripe\Admin\Tests\Api\RelationCreateTest\CreateParent;
use SilverStripe\Admin\Tests\Api\RelationCreateTest\CreateSpecialItem;
use SilverStripe\Admin\Tests\Api\RelationCreateTest\CreateTag;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\SecurityToken;

class RelationCreateTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        CreateParent::class,
        CreateItem::class,
        CreateSpecialItem::class,
        CreateHiddenItem::class,
        CreateExcludedItem::class,
        CreateNote::class,
        CreateTag::class,
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $this->servedClasses());
    }

    private function servedClasses(): array
    {
        $module = 'relation-create-test';
        return [
            ['class' => CreateParent::class, 'module' => $module, 'name' => 'parents'],
            ['class' => CreateItem::class, 'module' => $module, 'name' => 'items', 'exclude' => [CreateExcludedItem::class]],
            ['class' => CreateNote::class, 'module' => $module, 'name' => 'notes'],
            ['class' => CreateTag::class, 'module' => $module, 'name' => 'tags'],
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

    private function createParent(string $title = 'Open', bool $allowChildren = true): CreateParent
    {
        $parent = CreateParent::create(['Title' => $title, 'AllowChildren' => $allowChildren]);
        $parent->write();
        return $parent;
    }

    private function url(CreateParent $parent, string $path, string $query = ''): string
    {
        return "admin/api/relation-create-test/parents/{$parent->ID}/$path" . $query;
    }

    private function assertNoItem(): void
    {
        $this->assertSame(0, CreateItem::get()->count());
    }

    public function testRelationCreateOnAHasManyAnswersTheChildBelowTheUrlsParent(): void
    {
        $parent = $this->createParent('P');
        $this->actAs('administrator');
        $response = $this->send('POST', $this->url($parent, 'notes'), ['Title' => 'New']);
        $this->assertStatus(201, $response);
        $body = $this->decode($response);
        $this->assertSame(CreateNote::class, $body['meta']['className']);
        $this->assertSame('New', $body['Title']);
        $this->assertStringEndsWith("admin/api/relation-create-test/notes/{$body['ID']}", (string) $response->getHeader('Location'));
        $notes = CreateNote::get();
        $this->assertCount(1, $notes);
        $this->assertSame((string) $parent->ID, (string) $notes->first()->ParentID);
        $this->assertSame('New', $notes->first()->Title);
    }

    public function testRelationCreateOnAManyManyCreatesTheChildAndLinksIt(): void
    {
        $parent = $this->createParent('P');
        $this->actAs('administrator');
        $response = $this->send('POST', $this->url($parent, 'tags'), ['Title' => 'T']);
        $this->assertStatus(201, $response);
        $body = $this->decode($response);
        $this->assertSame(['T'], CreateTag::get()->column('Title'));
        $this->assertSame([(int) $body['ID']], array_map(intval(...), $parent->Tags()->column('ID')));
    }

    public function testForeignKeyInTheBodyIsNotWritableEvenWhenTheFormOffersIt(): void
    {
        $parent = $this->createParent('P');
        $other = $this->createParent('Q');
        $this->actAs('administrator');
        $response = $this->send('POST', $this->url($parent, 'items'), ['Title' => 'X', 'ParentID' => $other->ID]);
        $this->assertSingleError(422, 'field_not_writable', $response, 'ParentID');
        $this->assertNoItem();
    }

    public static function provideClassNameRulesOnAChildEntryWithSeveralCreatableClasses(): array
    {
        return [
            'no class' => [
                'body' => ['Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_served',
            ],
            'unserved subclass' => [
                'body' => ['ClassName' => CreateExcludedItem::class, 'Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_served',
            ],
            'class of another entry' => [
                'body' => ['ClassName' => CreateTag::class, 'Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_served',
            ],
            'hidden class' => [
                'body' => ['ClassName' => CreateHiddenItem::class, 'Title' => 'X'],
                'status' => 422,
                'code' => 'class_not_allowed',
            ],
            'served subclass' => [
                'body' => ['ClassName' => CreateSpecialItem::class, 'Title' => 'X'],
                'status' => 201,
                'code' => '',
            ],
        ];
    }

    #[DataProvider('provideClassNameRulesOnAChildEntryWithSeveralCreatableClasses')]
    public function testClassNameRulesOnAChildEntryWithSeveralCreatableClasses(array $body, int $status, string $code): void
    {
        $parent = $this->createParent();
        $this->actAs('administrator');
        $response = $this->send('POST', $this->url($parent, 'items'), $body);
        if ($status === 201) {
            $this->assertStatus(201, $response);
            $this->assertSame(CreateSpecialItem::class, $this->decode($response)['meta']['className']);
            $stored = CreateItem::get()->first();
            $this->assertSame(CreateSpecialItem::class, $stored->ClassName);
            $this->assertSame((string) $parent->ID, (string) $stored->ParentID);
        } else {
            $this->assertSingleError($status, $code, $response, 'ClassName');
            $this->assertNoItem();
        }
    }

    public function testGetApiRelationChildTypesNarrowsTheClassesOfACreate(): void
    {
        $parent = $this->createParent('Restricted');
        $this->actAs('administrator');
        $refused = $this->send('POST', $this->url($parent, 'items'), ['ClassName' => CreateSpecialItem::class, 'Title' => 'X']);
        $this->assertSingleError(422, 'class_not_allowed', $refused, 'ClassName');
        $this->assertNoItem();
        $allowed = $this->send('POST', $this->url($parent, 'items'), ['ClassName' => CreateItem::class, 'Title' => 'X']);
        $this->assertStatus(201, $allowed);
        $this->assertSame(CreateItem::class, $this->decode($allowed)['meta']['className']);
    }

    public function testEveryCheckOfTheNewChildGetsTheParent(): void
    {
        $open = $this->createParent('Open', true);
        $closed = $this->createParent('Closed', false);
        $this->actAs('editor');
        $body = ['ClassName' => CreateItem::class, 'Title' => 'X'];
        $this->assertSingleError(403, 'forbidden', $this->send('POST', $this->url($closed, 'items'), $body));
        $this->assertNoItem();
        $this->assertStatus(201, $this->send('POST', $this->url($open, 'items'), $body));
        $stored = CreateItem::get()->first();
        $this->assertSame('X', $stored->Title);
        $this->assertSame((string) $open->ID, (string) $stored->ParentID);
    }

    public function testTheParentsFormIsTheAuthorityForACreate(): void
    {
        $locked = $this->createParent('Locked');
        $hidden = $this->createParent('Hidden');
        $open = $this->createParent('Open');
        $this->actAs('administrator');
        $body = ['ClassName' => CreateItem::class, 'Title' => 'X'];
        $this->assertSingleError(403, 'forbidden', $this->send('POST', $this->url($locked, 'items'), $body));
        $this->assertSingleError(404, 'not_found', $this->send('POST', $this->url($hidden, 'items'), $body));
        $this->assertSingleError(404, 'not_found', $this->send('POST', $this->url($open, 'featured'), ['Title' => 'X']));
        $this->assertNoItem();
    }

    public static function provideChildFormValidatesTheRestOfTheBody(): array
    {
        return [
            'unknown key' => [
                'body' => ['ClassName' => CreateItem::class, 'Title' => 'X', 'Nope' => 1],
                'code' => 'field_not_writable',
                'field' => 'Nope',
            ],
            'validate failure' => [
                'body' => ['ClassName' => CreateItem::class, 'Title' => 'Invalid'],
                'code' => 'validation_failed',
                'field' => 'Title',
            ],
        ];
    }

    #[DataProvider('provideChildFormValidatesTheRestOfTheBody')]
    public function testChildFormValidatesTheRestOfTheBody(array $body, string $code, string $field): void
    {
        $parent = $this->createParent();
        $this->actAs('administrator');
        $this->assertSingleError(422, $code, $this->send('POST', $this->url($parent, 'items'), $body), $field);
        $this->assertNoItem();
    }

    public static function provideUnknownVariantIsInvalid(): array
    {
        return [
            'create' => [
                'method' => 'POST',
                'path' => 'items',
                'body' => ['ClassName' => CreateItem::class, 'Title' => 'X'],
            ],
            'types' => [
                'method' => 'GET',
                'path' => 'items/types',
                'body' => null,
            ],
        ];
    }

    #[DataProvider('provideUnknownVariantIsInvalid')]
    public function testUnknownVariantIsInvalid(string $method, string $path, ?array $body): void
    {
        $parent = $this->createParent();
        $this->actAs('administrator');
        $this->assertSingleError(400, 'invalid_variant', $this->send($method, $this->url($parent, $path, '?variant=nope'), $body));
        $this->assertNoItem();
    }

    public function testTypeListOfARelation(): void
    {
        $parent = $this->createParent();
        $this->actAs('administrator');
        $response = $this->send('GET', $this->url($parent, 'items/types'), null, 'type-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(2, $body['total']);
        $items = $body['items'];
        usort($items, fn (array $a, array $b) => strcmp($a['className'], $b['className']));
        $this->assertSame([
            ['className' => CreateItem::class, 'title' => (string) CreateItem::singleton()->i18n_singular_name()],
            [
                'className' => CreateSpecialItem::class,
                'title' => (string) CreateSpecialItem::singleton()->i18n_singular_name(),
                'description' => 'A special item',
            ],
        ], $items);
        foreach (['limit', 'offset', 'can'] as $key) {
            $this->assertArrayNotHasKey($key, $body);
        }
    }

    public function testTypeListFollowsGetApiRelationChildTypesAndCanCreateWithTheParent(): void
    {
        $restricted = $this->createParent('Restricted');
        $closed = $this->createParent('Closed', false);
        $this->actAs('administrator');
        $response = $this->send('GET', $this->url($restricted, 'items/types'), null, 'type-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame(1, $body['total']);
        $this->assertSame(CreateItem::class, $body['items'][0]['className']);
        $response = $this->send('GET', $this->url($closed, 'items/types'), null, 'type-list');
        $this->assertStatus(200, $response);
        $this->assertSame(['items' => [], 'total' => 0], $this->decode($response));
    }

    public function testTypeListNeedsAViewableParentAndARelation(): void
    {
        $hidden = $this->createParent('Hidden');
        $open = $this->createParent('Open');
        $this->actAs('administrator');
        $this->assertSingleError(404, 'not_found', $this->send('GET', $this->url($hidden, 'items/types'), null, 'type-list'));
        $this->assertSingleError(404, 'not_found', $this->send('GET', $this->url($open, 'nothing/types'), null, 'type-list'));
        $this->assertStatus(200, $this->send('GET', $this->url($open, 'items/types'), null, 'type-list'));
    }
}
