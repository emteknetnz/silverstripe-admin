<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\UserForms\Model\EditableFormField\EditableTextField;
use SilverStripe\UserForms\Model\Recipient\EmailRecipient;
use SilverStripe\UserForms\Model\UserDefinedForm;

class GridEtagTest extends ApiTestCase
{
    private const TOKEN_PATTERN = '/^"[0-9a-f]+"$/';

    private int $pageID = 0;

    private int $alphaID = 0;

    private int $stepID = 0;

    private int $emailFieldID = 0;

    private int $groupID = 0;

    private int $readerID = 0;

    private int $spareID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = UserDefinedForm::create(['Title' => 'Contact', 'URLSegment' => 'etag-contact']);
        $page->write();
        $this->pageID = $page->ID;
        $alpha = EmailRecipient::create(['EmailAddress' => 'alpha@example.com', 'EmailSubject' => 'Notice one', 'EmailFrom' => 'sender@example.com']);
        $page->EmailRecipients()->add($alpha);
        $this->alphaID = $alpha->ID;
        $beta = EmailRecipient::create(['EmailAddress' => 'beta@example.com', 'EmailSubject' => 'Notice two', 'EmailFrom' => 'sender@example.com']);
        $page->EmailRecipients()->add($beta);
        $page->createInitialFormStep(true);
        $this->stepID = $page->Fields()->first()->ID;
        $emailField = EditableTextField::create(['Title' => 'Email', 'Name' => 'EmailField', 'Sort' => 2]);
        $page->Fields()->add($emailField);
        $this->emailFieldID = $emailField->ID;
        $list = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($list as $i => $served) {
            if (($served['class'] ?? null) === Group::class) {
                $list[$i] = ['class' => Group::class, 'module' => 'framework', 'name' => 'groups', 'permission' => 'CMS_ACCESS_SecurityAdmin'];
            }
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $list);
        $group = Group::create(['Title' => 'Readers']);
        $group->write();
        $this->groupID = $group->ID;
        $reader = Member::create(['Email' => 'reader@example.com']);
        $reader->write();
        $group->DirectMembers()->add($reader);
        $this->readerID = $reader->ID;
        $spare = Member::create(['Email' => 'spare@example.com']);
        $spare->write();
        $this->spareID = $spare->ID;
        $this->actAs('admin');
        $this->activateSudoMode();
    }

    public function testHasManyGridCreateLeavesParentTokenUnchanged(): void
    {
        $before = $this->apiGet("cms/pages/{$this->pageID}")->getHeader('ETag');
        $response = $this->apiPost("cms/pages/{$this->pageID}/email-recipients", [
            'EmailAddress' => 'gamma@example.com',
            'EmailSubject' => 'Notice three',
            'EmailFrom' => 'sender@example.com',
        ]);
        $after = $this->apiGet("cms/pages/{$this->pageID}")->getHeader('ETag');
        $this->assertSame(201, $response->getStatusCode());
        $this->assertMatchesRegularExpression(self::TOKEN_PATTERN, $before ?? '');
        $this->assertSame($before, $after);
    }

    public function testHasManyGridDeleteLeavesParentTokenUnchanged(): void
    {
        $before = $this->apiGet("cms/pages/{$this->pageID}")->getHeader('ETag');
        $response = $this->apiDelete("cms/pages/{$this->pageID}/email-recipients/{$this->alphaID}");
        $after = $this->apiGet("cms/pages/{$this->pageID}")->getHeader('ETag');
        $this->assertSame(204, $response->getStatusCode());
        $this->assertMatchesRegularExpression(self::TOKEN_PATTERN, $before ?? '');
        $this->assertSame($before, $after);
    }

    public function testHasManyRowBatchPatchLeavesParentTokenUnchanged(): void
    {
        $before = $this->apiGet("cms/pages/{$this->pageID}")->getHeader('ETag');
        $response = $this->apiPatch("cms/pages/{$this->pageID}/fields", ['items' => [
            ['ID' => $this->emailFieldID, 'Sort' => 1],
            ['ID' => $this->stepID, 'Sort' => 2],
        ]]);
        $after = $this->apiGet("cms/pages/{$this->pageID}")->getHeader('ETag');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $this->decode($response)['errors'] ?? []);
        $this->assertMatchesRegularExpression(self::TOKEN_PATTERN, $before ?? '');
        $this->assertSame($before, $after);
    }

    public function testManyManyGridLinkLeavesParentTokenUnchanged(): void
    {
        $before = $this->apiGet("framework/groups/{$this->groupID}")->getHeader('ETag');
        $response = $this->apiPut("framework/groups/{$this->groupID}/members/{$this->spareID}");
        $after = $this->apiGet("framework/groups/{$this->groupID}")->getHeader('ETag');
        $this->assertSame(204, $response->getStatusCode());
        $this->assertMatchesRegularExpression(self::TOKEN_PATTERN, $before ?? '');
        $this->assertSame($before, $after);
        $this->assertNotNull(Group::get()->byID($this->groupID)->DirectMembers()->byID($this->spareID));
    }

    public function testManyManyGridUnlinkLeavesParentTokenUnchanged(): void
    {
        $before = $this->apiGet("framework/groups/{$this->groupID}")->getHeader('ETag');
        $response = $this->apiDelete("framework/groups/{$this->groupID}/members/{$this->readerID}");
        $after = $this->apiGet("framework/groups/{$this->groupID}")->getHeader('ETag');
        $this->assertSame(204, $response->getStatusCode());
        $this->assertMatchesRegularExpression(self::TOKEN_PATTERN, $before ?? '');
        $this->assertSame($before, $after);
        $this->assertNull(Group::get()->byID($this->groupID)->DirectMembers()->byID($this->readerID));
    }

    public function testPagePatchWithTokenFromBeforeGridWriteSaves(): void
    {
        $before = $this->apiGet("cms/pages/{$this->pageID}")->getHeader('ETag');
        $created = $this->apiPost("cms/pages/{$this->pageID}/email-recipients", [
            'EmailAddress' => 'gamma@example.com',
            'EmailSubject' => 'Notice three',
            'EmailFrom' => 'sender@example.com',
        ]);
        $deleted = $this->apiDelete("cms/pages/{$this->pageID}/email-recipients/{$this->alphaID}");
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['Title' => 'Contact renamed'], true, ['If-Match' => $before]);
        $body = $this->decode($response);
        $this->assertSame(201, $created->getStatusCode());
        $this->assertSame(204, $deleted->getStatusCode());
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Contact renamed', $body['Title'] ?? null);
        $this->assertMatchesRegularExpression(self::TOKEN_PATTERN, $body['meta']['etag'] ?? '');
        $this->assertNotSame($before, $body['meta']['etag']);
    }

    public function testGroupPatchWithTokenFromBeforeGridWriteSaves(): void
    {
        $before = $this->apiGet("framework/groups/{$this->groupID}")->getHeader('ETag');
        $linked = $this->apiPut("framework/groups/{$this->groupID}/members/{$this->spareID}");
        $response = $this->apiPatch("framework/groups/{$this->groupID}", ['Title' => 'Readers renamed'], true, ['If-Match' => $before]);
        $this->assertSame(204, $linked->getStatusCode());
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('Readers renamed', $this->decode($response)['Title'] ?? null);
    }

    private function decode(HTTPResponse $response): array
    {
        return json_decode((string) $response->getBody(), true) ?? [];
    }
}
