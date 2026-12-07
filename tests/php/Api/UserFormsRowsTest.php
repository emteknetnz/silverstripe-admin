<?php

namespace SilverStripe\Admin\Tests\Api;

use Page;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiController;
use SilverStripe\Admin\Tests\Api\ModuleRoutesTest\NotesListHandler;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\UserForms\Model\EditableFormField;
use SilverStripe\UserForms\Model\EditableFormField\EditableFieldGroup;
use SilverStripe\UserForms\Model\EditableFormField\EditableFieldGroupEnd;
use SilverStripe\UserForms\Model\EditableFormField\EditableFormStep;
use SilverStripe\UserForms\Model\EditableFormField\EditableMultipleOptionField;
use SilverStripe\UserForms\Model\EditableFormField\EditableTextField;
use SilverStripe\UserForms\Model\UserDefinedForm;
use SilverStripe\Versioned\Versioned;

class UserFormsRowsTest extends ApiTestCase
{
    private int $pageID = 0;

    private int $stepID = 0;

    private int $emailID = 0;

    private int $phoneID = 0;

    private int $otherRowID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = UserDefinedForm::create(['Title' => 'Contact', 'URLSegment' => 'rows-contact']);
        $page->write();
        $page->createInitialFormStep(true);
        $this->pageID = $page->ID;
        $this->stepID = $page->Fields()->first()->ID;
        $email = EditableTextField::create(['Title' => 'Email', 'Name' => 'EmailField', 'Sort' => 2]);
        $page->Fields()->add($email);
        $this->emailID = $email->ID;
        $phone = EditableTextField::create(['Title' => 'Phone', 'Name' => 'PhoneField', 'Sort' => 3]);
        $page->Fields()->add($phone);
        $this->phoneID = $phone->ID;
        $other = UserDefinedForm::create(['Title' => 'Other', 'URLSegment' => 'rows-other']);
        $other->write();
        $otherRow = EditableTextField::create(['Title' => 'Other row', 'Name' => 'OtherField', 'Sort' => 1]);
        $other->Fields()->add($otherRow);
        $this->otherRowID = $otherRow->ID;
    }

    public function testRelationListReturnsRowsInSortOrderWithClasses(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/fields");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(3, $body['total'] ?? null);
        $this->assertSame([$this->stepID, $this->emailID, $this->phoneID], array_column($body['items'], 'ID'));
        $classNames = array_map(fn (array $item) => $item['meta']['className'] ?? null, $body['items']);
        $this->assertSame([EditableFormStep::class, EditableTextField::class, EditableTextField::class], $classNames);
        $this->assertSame('Email', $body['items'][1]['Title'] ?? null);
    }

    public function testRelationListOnPageWithNoRowsWritesInitialStep(): void
    {
        $this->actAs('admin');
        $empty = UserDefinedForm::create(['Title' => 'Empty', 'URLSegment' => 'rows-empty']);
        $empty->write();
        $this->assertSame(0, EditableFormField::get()->filter('ParentID', $empty->ID)->count());
        $response = $this->apiGet("cms/pages/{$empty->ID}/fields");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(1, $body['total'] ?? null);
        $this->assertSame(EditableFormStep::class, $body['items'][0]['meta']['className'] ?? null);
        $this->assertSame('First Page', $body['items'][0]['Title'] ?? null);
        $rows = EditableFormField::get()->filter('ParentID', $empty->ID);
        $this->assertSame(1, $rows->count());
        $this->assertSame(1, (int) $rows->first()->Sort);
    }

    public function testRelationChildTypesListFieldAndStructuralClasses(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/fields/types");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $items = $body['items'] ?? [];
        $classNames = array_column($items, 'className');
        $this->assertContains(EditableTextField::class, $classNames);
        $this->assertContains(EditableFormStep::class, $classNames);
        $this->assertContains(EditableFieldGroup::class, $classNames);
        $this->assertContains(EditableFieldGroupEnd::class, $classNames);
        $this->assertNotContains(EditableFormField::class, $classNames);
        $this->assertNotContains(EditableMultipleOptionField::class, $classNames);
        $this->assertSame(count($items), $body['total'] ?? null);
        $textItem = $items[array_search(EditableTextField::class, $classNames, true)] ?? [];
        $this->assertSame(EditableTextField::singleton()->i18n_singular_name(), $textItem['title'] ?? null);
    }

    public function testRelationCreateAddsOneDraftRowWithPolymorphicParent(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->pageID}/fields", [
            'ClassName' => EditableTextField::class,
            'Title' => 'Name',
        ]);
        $body = $this->decode($response);
        $this->assertSame(201, $response->getStatusCode());
        $newID = $body['ID'] ?? null;
        $this->assertIsInt($newID);
        $this->assertGreaterThan(0, $newID);
        $this->assertNotContains($newID, [$this->stepID, $this->emailID, $this->phoneID, $this->otherRowID]);
        $this->assertSame('Name', $body['Title'] ?? null);
        $this->assertSame(EditableTextField::class, $body['meta']['className'] ?? null);
        $this->assertStringEndsWith("/admin/api/userforms/editable-form-fields/{$newID}", $response->getHeader('Location'));
        $row = EditableFormField::get()->byID($newID);
        $this->assertSame($this->pageID, (int) $row->ParentID);
        $this->assertSame(UserDefinedForm::class, $row->ParentClass);
        $this->assertNull(Versioned::get_by_stage(EditableFormField::class, Versioned::LIVE)->byID($newID));
        $this->assertSame(4, $this->countRows());
    }

    public function testRelationCreateOfBaseClassIsNotAllowed(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->pageID}/fields", [
            'ClassName' => EditableFormField::class,
            'Title' => 'Base',
        ]);
        $this->assertApiError($response, 422, 'class_not_allowed');
        $this->assertSame(3, $this->countRows());
    }

    public function testBatchWithOneEditAndOneCreateAnswersBothRowsInOrder(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("cms/pages/{$this->pageID}/fields", ['items' => [
            ['ID' => $this->emailID, 'Title' => 'Email address'],
            ['ClassName' => EditableTextField::class, 'Title' => 'Mobile'],
        ]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(2, $body['items'] ?? []);
        $this->assertSame($this->emailID, $body['items'][0]['ID'] ?? null);
        $this->assertSame('Email address', $body['items'][0]['Title'] ?? null);
        $newID = $body['items'][1]['ID'] ?? null;
        $this->assertIsInt($newID);
        $this->assertGreaterThan(0, $newID);
        $this->assertNotContains($newID, [$this->stepID, $this->emailID, $this->phoneID]);
        $this->assertSame('Mobile', $body['items'][1]['Title'] ?? null);
        $this->assertSame(EditableTextField::class, $body['items'][1]['meta']['className'] ?? null);
        $this->assertSame('Email address', EditableFormField::get()->byID($this->emailID)->Title);
        $created = EditableFormField::get()->byID($newID);
        $this->assertSame($this->pageID, (int) $created->ParentID);
        $this->assertSame(UserDefinedForm::class, $created->ParentClass);
        $this->assertSame(4, $this->countRows());
    }

    public function testSortItemIsFinalPositionAndOtherRowsRenumber(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("cms/pages/{$this->pageID}/fields", ['items' => [
            ['ID' => $this->phoneID, 'Sort' => 2],
        ]]);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(1, (int) EditableFormField::get()->byID($this->stepID)->Sort);
        $this->assertSame(2, (int) EditableFormField::get()->byID($this->phoneID)->Sort);
        $this->assertSame(3, (int) EditableFormField::get()->byID($this->emailID)->Sort);
        $list = $this->decode($this->apiGet("cms/pages/{$this->pageID}/fields"));
        $this->assertSame([$this->stepID, $this->phoneID, $this->emailID], array_column($list['items'] ?? [], 'ID'));
    }

    public function testRefusedItemFailsWholeBatchWithItsIndex(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("cms/pages/{$this->pageID}/fields", ['items' => [
            ['ID' => $this->emailID, 'Title' => 'Changed'],
            ['ID' => $this->phoneID, 'Name' => 'Field'],
        ]]);
        $body = $this->decode($response);
        $this->assertSame(422, $response->getStatusCode());
        $this->assertSame('error', $body['status'] ?? null);
        $errors = $body['errors'] ?? [];
        $matching = array_filter($errors, fn (array $error) => ($error['index'] ?? null) === 1
            && ($error['id'] ?? null) === $this->phoneID
            && ($error['code'] ?? null) === 'validation_failed');
        $this->assertNotEmpty($matching);
        $this->assertSame([], array_filter($errors, fn (array $error) => ($error['index'] ?? null) === 0));
        $this->assertSame('Email', EditableFormField::get()->byID($this->emailID)->Title);
        $this->assertSame('PhoneField', EditableFormField::get()->byID($this->phoneID)->Name);
    }

    public function testRowOfAnotherPageIsNotFoundItemAndNothingChanges(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("cms/pages/{$this->pageID}/fields", ['items' => [
            ['ID' => $this->emailID, 'Title' => 'Changed'],
            ['ID' => $this->otherRowID, 'Title' => 'Hijack'],
        ]]);
        $body = $this->decode($response);
        $this->assertSame(404, $response->getStatusCode());
        $matching = array_filter($body['errors'] ?? [], fn (array $error) => ($error['index'] ?? null) === 1
            && ($error['id'] ?? null) === $this->otherRowID
            && ($error['code'] ?? null) === 'not_found');
        $this->assertNotEmpty($matching);
        $this->assertSame('Email', EditableFormField::get()->byID($this->emailID)->Title);
        $this->assertSame('Other row', EditableFormField::get()->byID($this->otherRowID)->Title);
    }

    public function testRelationTheFormDoesNotOfferIsRefusedOnRead(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/virtual-pages");
        $this->assertApiError($response, 403, 'forbidden');
    }

    public function testViewerCannotBatchWriteRows(): void
    {
        $this->actAs('viewer');
        $response = $this->apiPatch("cms/pages/{$this->pageID}/fields", ['items' => [
            ['ID' => $this->emailID, 'Title' => 'Changed'],
        ]]);
        $body = $this->decode($response);
        $this->assertSame(403, $response->getStatusCode());
        $this->assertSame('forbidden', $body['errors'][0]['code'] ?? null);
        $this->assertSame('Email', EditableFormField::get()->byID($this->emailID)->Title);
    }

    public function testMoreThanOneHundredItemsIsRefusedWhole(): void
    {
        $this->actAs('admin');
        $items = [];
        for ($i = 1; $i <= 101; $i++) {
            $items[] = ['ClassName' => EditableTextField::class, 'Title' => "Row $i"];
        }
        $response = $this->apiPatch("cms/pages/{$this->pageID}/fields", ['items' => $items]);
        $this->assertApiError($response, 422, 'validation_failed', 'items');
        $this->assertSame(3, $this->countRows());
    }

    public function testPageTypesRouteStillListsChildPageClasses(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/types");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $classNames = array_column($body['items'] ?? [], 'className');
        $this->assertContains(Page::class, $classNames);
        $this->assertSame([], array_intersect($classNames, [
            EditableTextField::class,
            EditableFormStep::class,
            EditableFormField::class,
        ]));
    }

    public function testSubResourceOnSamePageStillAnswers(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/versions");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertIsInt($body['total'] ?? null);
        $this->assertGreaterThanOrEqual(1, $body['total']);
        $this->assertArrayHasKey('version', $body['items'][0] ?? []);
    }

    public function testSubResourceNameWinsOverRelationOfSameSegment(): void
    {
        NotesListHandler::$calls = [];
        Config::modify()->merge(ApiController::class, 'sub_resources', [
            ['name' => 'fields', 'list' => NotesListHandler::class],
        ]);
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/fields");
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['handler' => 'list', 'recordID' => $this->pageID], $this->decode($response));
        $this->assertSame([$this->pageID], NotesListHandler::$calls);
    }

    public static function provideSegmentThatIsNotServedRelationStaysNotFound(): array
    {
        return [
            'model spelling of the relation' => [
                'method' => 'GET',
                'segment' => 'Fields',
            ],
            'has_one' => [
                'method' => 'GET',
                'segment' => 'parent',
            ],
            'has_many of an unserved child class' => [
                'method' => 'GET',
                'segment' => 'back-links',
            ],
            'unknown name on a batch write' => [
                'method' => 'PATCH',
                'segment' => 'no-such-thing',
            ],
        ];
    }

    #[DataProvider('provideSegmentThatIsNotServedRelationStaysNotFound')]
    public function testSegmentThatIsNotServedRelationStaysNotFound(string $method, string $segment): void
    {
        $this->actAs('admin');
        $path = "cms/pages/{$this->pageID}/{$segment}";
        $response = $method === 'GET'
            ? $this->apiGet($path)
            : $this->apiPatch($path, ['items' => [['ID' => $this->emailID, 'Title' => 'x']]]);
        $this->assertApiError($response, 404, 'not_found');
        $this->assertSame('Email', EditableFormField::get()->byID($this->emailID)->Title);
    }

    public function testDeleteRowRemovesItFromDraftOnly(): void
    {
        $this->actAs('admin');
        EditableFormField::get()->byID($this->emailID)->publishSingle();
        $response = $this->apiDelete("cms/pages/{$this->pageID}/fields/{$this->emailID}");
        $this->assertSame(204, $response->getStatusCode());
        $this->assertNull(Versioned::get_by_stage(EditableFormField::class, Versioned::DRAFT)->byID($this->emailID));
        $this->assertNotNull(Versioned::get_by_stage(EditableFormField::class, Versioned::LIVE)->byID($this->emailID));
        $this->assertSame(2, $this->countRows());
    }

    public function testViewerCannotDeleteRow(): void
    {
        $this->actAs('viewer');
        $response = $this->apiDelete("cms/pages/{$this->pageID}/fields/{$this->emailID}");
        $this->assertApiError($response, 403, 'forbidden');
        $this->assertSame(3, $this->countRows());
        $this->assertNotNull(EditableFormField::get()->byID($this->emailID));
    }

    public function testDeleteOfRowOfAnotherPageIsNotFoundAndDeletesNothing(): void
    {
        $this->actAs('admin');
        $response = $this->apiDelete("cms/pages/{$this->pageID}/fields/{$this->otherRowID}");
        $this->assertApiError($response, 404, 'not_found');
        $this->assertNotNull(EditableFormField::get()->byID($this->otherRowID));
    }

    private function countRows(): int
    {
        return EditableFormField::get()
            ->filter(['ParentID' => $this->pageID, 'ParentClass' => UserDefinedForm::class])
            ->count();
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }
}
