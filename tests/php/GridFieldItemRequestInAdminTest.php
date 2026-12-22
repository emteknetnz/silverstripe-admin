<?php

namespace SilverStripe\Admin\Tests;

use SilverStripe\Admin\Tests\GridFieldItemRequestInAdminTest\ItemAdminController;
use SilverStripe\Admin\Tests\GridFieldItemRequestInAdminTest\ItemRecord;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Control\Session;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\GridField\GridFieldDetailForm;
use SilverStripe\Forms\GridField\GridFieldDetailForm_ItemRequest;
use SilverStripe\Forms\TextField;

class GridFieldItemRequestInAdminTest extends SapphireTest
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        ItemRecord::class,
    ];

    private ItemAdminController $controller;

    protected function setUp(): void
    {
        parent::setUp();
        $this->controller = new ItemAdminController();
        $request = new HTTPRequest('POST', 'admin/gridfield-item-test');
        $request->setSession(new Session([]));
        $this->controller->setRequest($request);
        $this->controller->pushCurrent();
    }

    protected function tearDown(): void
    {
        $this->controller->popCurrent();
        parent::tearDown();
    }

    private function makeItemRequest(ItemRecord $record): GridFieldDetailForm_ItemRequest
    {
        $detailForm = new GridFieldDetailForm();
        $detailForm->setFields(FieldList::create(TextField::create('Title')));
        $gridField = GridField::create('Items', 'Items', ItemRecord::get());
        Form::create($this->controller, 'Form', FieldList::create($gridField), FieldList::create());
        return new GridFieldDetailForm_ItemRequest($gridField, $detailForm, $record, $this->controller, 'ItemEditForm');
    }

    public function testDeleteCompletesUnderAnAdminControllerWithoutAnEditForm(): void
    {
        $record = ItemRecord::create(['Title' => 'Doomed item']);
        $id = $record->write();
        $itemRequest = $this->makeItemRequest($record);
        $response = $itemRequest->doDelete([], $itemRequest->ItemEditForm());
        $this->assertInstanceOf(HTTPResponse::class, $response);
        $this->assertSame(302, $response->getStatusCode());
        $this->assertNull(ItemRecord::get()->byID($id));
    }

    public function testItemEditFormRendersUnderAnAdminController(): void
    {
        $record = ItemRecord::create(['Title' => 'Visible item']);
        $record->write();
        $html = (string) $this->makeItemRequest($record)->ItemEditForm()->forTemplate();
        $this->assertStringContainsString('name="Title"', $html);
        $this->assertStringContainsString('Visible item', $html);
    }
}
