<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Forms\Form;
use SilverStripe\Security\Member;
use SilverStripe\UserForms\Model\EditableFormField;
use SilverStripe\UserForms\Model\EditableFormField\EditableFormStep;
use SilverStripe\UserForms\Model\EditableFormField\EditableTextField;
use SilverStripe\UserForms\Model\Recipient\EmailRecipient;
use SilverStripe\UserForms\Model\UserDefinedForm;

class GridCreateAccessTest extends ApiTestCase
{
    private int $pageID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = UserDefinedForm::create(['Title' => 'Access form', 'URLSegment' => 'access-form']);
        $page->write();
        $this->pageID = $page->ID;
    }

    public function testEditorSeesCanCreateOnRecipientsGrid(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $this->assertSame(200, $response->getStatusCode());
        $grid = $this->findGrid($this->decode($response), 'EmailRecipients');
        $this->assertNotSame([], $grid);
        $this->assertTrue($grid['data']['relation']['canCreate']);
        $this->assertFalse($grid['data']['relation']['readOnly']);
    }

    public function testEditorCanPostRecipientToPageList(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->pageID}/email-recipients", $this->createRecipientBody());
        $this->assertSame(201, $response->getStatusCode());
        $body = $this->decode($response);
        $this->assertSame(EmailRecipient::class, $body['meta']['className']);
        $recipient = EmailRecipient::get()->byID($body['ID']);
        $this->assertNotNull($recipient);
        $this->assertSame((string) $this->pageID, (string) $recipient->FormID);
        $this->assertSame(1, UserDefinedForm::get()->byID($this->pageID)->EmailRecipients()->count());
    }

    public function testParentContextWinsOverFormContext(): void
    {
        $pageA = UserDefinedForm::get()->byID($this->pageID);
        $pageB = $this->createLockedPage();
        $this->assertTrue(EmailRecipient::singleton()->canCreate($this->findEditor(), ['Parent' => $pageA, Form::class => $pageB]));
    }

    public function testFormContextDecidesWhenParentIsAbsent(): void
    {
        $pageA = UserDefinedForm::get()->byID($this->pageID);
        $pageB = $this->createLockedPage();
        $editor = $this->findEditor();
        $this->assertTrue(EmailRecipient::singleton()->canCreate($editor, [Form::class => $pageA]));
        $this->assertFalse(EmailRecipient::singleton()->canCreate($editor, [Form::class => $pageB]));
    }

    public function testViewerCannotCreateRecipient(): void
    {
        $this->actAs('viewer');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $this->assertSame(200, $response->getStatusCode());
        $grid = $this->findGrid($this->decode($response), 'EmailRecipients');
        $this->assertFalse($grid['data']['relation']['canCreate']);
        $this->assertApiError($this->apiPost("cms/pages/{$this->pageID}/email-recipients", $this->createRecipientBody()), 403, 'forbidden');
        $this->assertSame(0, UserDefinedForm::get()->byID($this->pageID)->EmailRecipients()->count());
    }

    public function testEditorCanPostStructuralRowToPageFields(): void
    {
        $this->actAs('editor');
        $response = $this->apiPost("cms/pages/{$this->pageID}/fields", ['ClassName' => EditableFormStep::class]);
        $this->assertSame(201, $response->getStatusCode());
        $body = $this->decode($response);
        $row = EditableFormField::get()->byID($body['ID']);
        $this->assertNotNull($row);
        $this->assertSame((string) $this->pageID, (string) $row->ParentID);
        $this->assertSame(UserDefinedForm::class, $row->ParentClass);
    }

    public function testEditorCanPostEditableTextFieldToPageFields(): void
    {
        $this->actAs('editor');
        $types = array_column($this->decode($this->apiGet("cms/pages/{$this->pageID}/fields/types"))['items'] ?? [], 'className');
        $this->assertContains(EditableTextField::class, $types);
        $response = $this->apiPost("cms/pages/{$this->pageID}/fields", ['ClassName' => EditableTextField::class, 'Title' => 'Name']);
        $this->assertSame(201, $response->getStatusCode());
        $row = EditableFormField::get()->byID($this->decode($response)['ID']);
        $this->assertInstanceOf(EditableTextField::class, $row);
        $this->assertSame('Name', $row->Title);
    }

    public function testViewerCannotPostEditableTextFieldToPageFields(): void
    {
        $this->actAs('viewer');
        $before = UserDefinedForm::get()->byID($this->pageID)->Fields()->count();
        $response = $this->apiPost("cms/pages/{$this->pageID}/fields", ['ClassName' => EditableTextField::class, 'Title' => 'Name']);
        $this->assertSame(403, $response->getStatusCode());
        $this->assertSame($before, UserDefinedForm::get()->byID($this->pageID)->Fields()->count());
    }

    private function createRecipientBody(): array
    {
        return ['EmailAddress' => 'new@example.com', 'EmailFrom' => 'site@example.com', 'EmailSubject' => 'Hello'];
    }

    private function createLockedPage(): UserDefinedForm
    {
        $page = UserDefinedForm::create(['Title' => 'Locked form', 'URLSegment' => 'locked-form', 'CanEditType' => 'OnlyTheseUsers']);
        $page->write();
        return $page;
    }

    private function findEditor(): Member
    {
        return Member::get()->filter('Email', 'editor@example.com')->first();
    }

    private function findGrid(array $body, string $name): array
    {
        foreach ($this->findFields($body['schema']['fields'] ?? [], $name) as $field) {
            if (($field['component'] ?? null) === 'RelationGrid') {
                return $field;
            }
        }
        return [];
    }

    private function decode(HTTPResponse $response): array
    {
        $body = json_decode($response->getBody(), true);
        return is_array($body) ? $body : [];
    }

    private function findFields(array $fields, string $name): array
    {
        $found = [];
        foreach ($fields as $field) {
            if (($field['name'] ?? null) === $name) {
                $found[] = $field;
            }
            $found = array_merge($found, $this->findFields($field['children'] ?? [], $name));
        }
        return $found;
    }
}
