<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Tests\Api\RelationGridTest\GridTeam;
use SilverStripe\Admin\Tests\Api\ThroughRelationsTest\ThroughMembership;
use SilverStripe\Admin\Tests\Api\ThroughRelationsTest\ThroughPlayer;
use SilverStripe\Admin\Tests\Api\ThroughRelationsTest\ThroughSponsor;
use SilverStripe\Admin\Tests\Api\ThroughRelationsTest\ThroughTeam;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\UserForms\Model\Recipient\EmailRecipient;
use SilverStripe\UserForms\Model\UserDefinedForm;

class RelationGridTest extends ApiTestCase
{
    protected static $extra_dataobjects = [
        ThroughTeam::class,
        ThroughPlayer::class,
        ThroughMembership::class,
        ThroughSponsor::class,
        GridTeam::class,
    ];

    private int $pageID = 0;

    private int $betaID = 0;

    private int $alphaID = 0;

    protected function setUp(): void
    {
        parent::setUp();
        $page = UserDefinedForm::create(['Title' => 'Contact', 'URLSegment' => 'grid-contact']);
        $page->write();
        $this->pageID = $page->ID;
        $beta = EmailRecipient::create(['EmailAddress' => 'beta@example.com', 'EmailSubject' => 'Notice two', 'EmailFrom' => 'sender@example.com']);
        $page->EmailRecipients()->add($beta);
        $this->betaID = $beta->ID;
        $alpha = EmailRecipient::create(['EmailAddress' => 'alpha@example.com', 'EmailSubject' => 'Notice one', 'EmailFrom' => 'sender@example.com']);
        $page->EmailRecipients()->add($alpha);
        $this->alphaID = $alpha->ID;
    }

    public function testUserFormsPageServesEmailRecipientsAsRelationGrid(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $body = $this->decode($response);
        $tabs = $this->findFields($body['schema']['fields'] ?? [], 'Recipients');
        $grid = $this->findGrid($body, 'EmailRecipients');
        $relation = $grid['data']['relation'] ?? [];
        $keys = array_keys($relation);
        sort($keys);
        $expectedKeys = ['name', 'title', 'kind', 'list', 'resource', 'columns', 'sort', 'canCreate', 'canLink', 'remove', 'readOnly', 'bulk'];
        sort($expectedKeys);
        $columns = [];
        foreach (EmailRecipient::singleton()->summaryFields() as $name => $title) {
            $columns[] = ['name' => $name, 'title' => $title, 'sortable' => true];
        }
        $title = UserDefinedForm::singleton()->fieldLabel('EmailRecipients');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $tabs);
        $this->assertSame(['EmailRecipients'], array_column($tabs[0]['children'] ?? [], 'name'));
        $this->assertSame('RelationGrid', $tabs[0]['children'][0]['component'] ?? null);
        $this->assertSame($expectedKeys, $keys);
        $this->assertSame('EmailRecipients', $relation['name'] ?? null);
        $this->assertNotSame('', $title);
        $this->assertSame($title, $relation['title'] ?? null);
        $this->assertSame('has_many', $relation['kind'] ?? null);
        $this->assertSame("/admin/api/cms/pages/{$this->pageID}/email-recipients", $relation['list'] ?? null);
        $this->assertSame('userforms/email-recipients', $relation['resource'] ?? null);
        $this->assertSame($columns, $relation['columns'] ?? null);
        $this->assertNull($relation['sort']);
        $this->assertTrue($relation['canCreate'] ?? null);
        $this->assertFalse($relation['canLink'] ?? null);
        $this->assertSame('delete', $relation['remove'] ?? null);
        $this->assertFalse($relation['readOnly'] ?? null);
        $this->assertSame(['remove'], $relation['bulk'] ?? null);
    }

    public function testGroupSchemaServesMembersAsManyManyRelationGrid(): void
    {
        $groupID = $this->createGroupFixture()['groupID'];
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiGet("framework/groups/$groupID/schema");
        $body = $this->decode($response);
        $found = $this->findFields($body['schema']['fields'] ?? [], 'Members');
        $grids = array_values(array_filter($found, fn (array $field) => ($field['component'] ?? null) === 'RelationGrid'));
        $tabs = array_values(array_filter($found, fn (array $field) => ($field['component'] ?? null) !== 'RelationGrid'));
        $relation = $grids[0]['data']['relation'] ?? [];
        $title = Group::singleton()->fieldLabel('Members');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(2, $found);
        $this->assertCount(1, $grids);
        $this->assertCount(1, $tabs);
        $this->assertContains($grids[0], $tabs[0]['children'] ?? []);
        $this->assertSame('many_many', $relation['kind'] ?? null);
        $this->assertNotSame('', $title);
        $this->assertSame($title, $relation['title'] ?? null);
        $this->assertSame("/admin/api/framework/groups/$groupID/members", $relation['list'] ?? null);
        $this->assertSame('framework/members', $relation['resource'] ?? null);
        $this->assertTrue($relation['canLink'] ?? null);
        $this->assertSame('unlink', $relation['remove'] ?? null);
        $this->assertFalse($relation['readOnly'] ?? null);
        $this->assertNull($relation['sort']);
    }

    public function testRelationGridKeepsPositionAndThroughRelationIsManyMany(): void
    {
        $this->serveThroughClasses();
        $team = ThroughTeam::create(['Title' => 'Reds']);
        $team->write();
        $gridTeam = GridTeam::create(['Title' => 'Blues']);
        $gridTeam->write();
        $this->actAs('admin');
        $teamBody = $this->decode($this->apiGet("through-test/through-teams/{$team->ID}/schema"));
        $gridBody = $this->decode($this->apiGet("through-test/grid-teams/{$gridTeam->ID}/schema"));
        $players = $this->findGrid($teamBody, 'Players')['data']['relation'] ?? [];
        $sponsors = $this->findGrid($teamBody, 'Sponsors')['data']['relation'] ?? [];
        $mainTabs = array_values(array_filter(
            $this->findFields($gridBody['schema']['fields'] ?? [], 'Main'),
            fn (array $field) => isset($field['children'])
        ));
        $this->assertSame('many_many', $players['kind'] ?? null);
        $this->assertSame('Sort', $players['sort'] ?? null);
        $this->assertSame('many_many', $sponsors['kind'] ?? null);
        $this->assertNull($sponsors['sort']);
        $this->assertCount(1, $mainTabs);
        $this->assertSame(['Title', 'Sponsors', 'Motto'], array_column($mainTabs[0]['children'], 'name'));
        $this->assertSame('RelationGrid', $mainTabs[0]['children'][1]['component'] ?? null);
    }

    public function testReadOnlyUserGetsReadOnlyRelationGrid(): void
    {
        $page = UserDefinedForm::get()->byID($this->pageID);
        $page->CanEditType = 'OnlyTheseUsers';
        $page->write();
        $this->actAs('viewer');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $body = $this->decode($response);
        $grid = $this->findGrid($body, 'EmailRecipients');
        $relation = $grid['data']['relation'] ?? [];
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('RelationGrid', $grid['component'] ?? null);
        $this->assertTrue($relation['readOnly'] ?? null);
        $this->assertFalse($relation['canCreate'] ?? null);
        $this->assertFalse($relation['canLink'] ?? null);
        $this->assertSame("/admin/api/cms/pages/{$this->pageID}/email-recipients", $relation['list'] ?? null);
    }

    public function testGridOfUnservedChildClassStaysOutOfSchema(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $components = array_column($this->findFields($body['schema']['fields'] ?? [], 'Submissions'), 'component');
        $this->assertSame(['TabItem'], $components);
    }

    public function testPatchNamingHasManyRelationGridIsRefused(): void
    {
        $this->actAs('admin');
        $response = $this->apiPatch("cms/pages/{$this->pageID}", ['EmailRecipients' => []]);
        $this->assertApiError($response, 422, 'field_not_writable', 'EmailRecipients');
        $this->assertSame(2, UserDefinedForm::get()->byID($this->pageID)->EmailRecipients()->count());
    }

    public function testPatchNamingManyManyRelationGridIsRefused(): void
    {
        $fixture = $this->createGroupFixture();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPatch("framework/groups/{$fixture['groupID']}", ['Members' => [$fixture['spareID']]]);
        $this->assertApiError($response, 422, 'field_not_writable', 'Members');
        $this->assertNull(Group::get()->byID($fixture['groupID'])->DirectMembers()->byID($fixture['spareID']));
    }

    public function testUserFormsPageServesFieldsAsSortedHasManyRelationGrid(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/schema");
        $body = $this->decode($response);
        $grid = $this->findGrid($body, 'Fields');
        $relation = $grid['data']['relation'] ?? [];
        $this->assertSame('RelationGrid', $grid['component'] ?? null);
        $this->assertSame('has_many', $relation['kind'] ?? null);
        $this->assertSame('Sort', $relation['sort'] ?? null);
        $this->assertSame('userforms/editable-form-fields', $relation['resource'] ?? null);
        $this->assertSame("/admin/api/cms/pages/{$this->pageID}/fields", $relation['list'] ?? null);
    }

    public function testLinkExistingConfigChangesCanLink(): void
    {
        $groupID = $this->createGroupFixture(['Members' => ['link_existing' => false]])['groupID'];
        $this->actAs('admin');
        $this->activateSudoMode();
        $body = $this->decode($this->apiGet("framework/groups/$groupID/schema"));
        $relation = $this->findGrid($body, 'Members')['data']['relation'] ?? [];
        $this->assertFalse($relation['canLink'] ?? null);
        $this->assertSame('unlink', $relation['remove'] ?? null);
    }

    public function testEmailRecipientsListSortsByColumnBothDirections(): void
    {
        $this->actAs('admin');
        $ascending = $this->apiGet("cms/pages/{$this->pageID}/email-recipients", ['sort' => 'EmailAddress']);
        $descending = $this->apiGet("cms/pages/{$this->pageID}/email-recipients", ['sort' => '-EmailAddress']);
        $this->assertSame(200, $ascending->getStatusCode());
        $this->assertSame(200, $descending->getStatusCode());
        $this->assertSame(['alpha@example.com', 'beta@example.com'], array_column($this->decode($ascending)['items'] ?? [], 'EmailAddress'));
        $this->assertSame(['beta@example.com', 'alpha@example.com'], array_column($this->decode($descending)['items'] ?? [], 'EmailAddress'));
    }

    public function testEmailRecipientsListPagesWithLimitAndOffset(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/email-recipients", ['limit' => 1, 'offset' => 1, 'sort' => 'EmailAddress']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(1, $body['items'] ?? []);
        $this->assertSame(2, $body['total'] ?? null);
        $this->assertSame('beta@example.com', $body['items'][0]['EmailAddress'] ?? null);
    }

    public function testEmailRecipientsListFiltersByQuery(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("cms/pages/{$this->pageID}/email-recipients", ['q' => 'alph']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([$this->alphaID], array_column($body['items'] ?? [], 'ID'));
        $this->assertSame(1, $body['total'] ?? null);
    }

    public function testPostToEmailRecipientsCreatesRecipientBelowPage(): void
    {
        $this->actAs('admin');
        $response = $this->apiPost("cms/pages/{$this->pageID}/email-recipients", [
            'EmailAddress' => 'gamma@example.com',
            'EmailSubject' => 'Notice three',
            'EmailFrom' => 'sender@example.com',
        ]);
        $body = $this->decode($response);
        $created = EmailRecipient::get()->filter('EmailAddress', 'gamma@example.com')->first();
        $this->assertSame(201, $response->getStatusCode());
        $this->assertSame('gamma@example.com', $body['EmailAddress'] ?? null);
        $this->assertSame(3, UserDefinedForm::get()->byID($this->pageID)->EmailRecipients()->count());
        $this->assertNotNull($created);
        $this->assertSame((string) $this->pageID, (string) $created->FormID);
        $this->assertSame(UserDefinedForm::class, $created->FormClass);
    }

    public function testDeleteOfEmailRecipientDeletesIt(): void
    {
        $this->actAs('admin');
        $response = $this->apiDelete("cms/pages/{$this->pageID}/email-recipients/{$this->alphaID}");
        $this->assertSame(204, $response->getStatusCode());
        $this->assertNull(EmailRecipient::get()->byID($this->alphaID));
        $this->assertNotNull(EmailRecipient::get()->byID($this->betaID));
    }

    public function testPutOnGroupMembersLinksExistingMember(): void
    {
        $fixture = $this->createGroupFixture();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPut("framework/groups/{$fixture['groupID']}/members/{$fixture['spareID']}");
        $this->assertSame(204, $response->getStatusCode());
        $this->assertNotNull(Group::get()->byID($fixture['groupID'])->DirectMembers()->byID($fixture['spareID']));
    }

    public function testDeleteOnGroupMembersUnlinksAndKeepsMember(): void
    {
        $fixture = $this->createGroupFixture();
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiDelete("framework/groups/{$fixture['groupID']}/members/{$fixture['readerID']}");
        $this->assertSame(204, $response->getStatusCode());
        $this->assertNotNull(Member::get()->byID($fixture['readerID']));
        $this->assertNull(Group::get()->byID($fixture['groupID'])->DirectMembers()->byID($fixture['readerID']));
    }

    /**
     * @return array{groupID: int, readerID: int, spareID: int}
     */
    private function createGroupFixture(array $relations = []): array
    {
        $entry = ['class' => Group::class, 'module' => 'framework', 'name' => 'groups', 'permission' => 'CMS_ACCESS_SecurityAdmin'];
        if ($relations) {
            $entry['relations'] = $relations;
        }
        $list = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($list as $i => $served) {
            if (($served['class'] ?? null) === Group::class) {
                $list[$i] = $entry;
            }
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $list);
        $group = Group::create(['Title' => 'Readers']);
        $group->write();
        $reader = Member::create(['Email' => 'reader@example.com']);
        $reader->write();
        $group->DirectMembers()->add($reader);
        $spare = Member::create(['Email' => 'spare@example.com']);
        $spare->write();
        return ['groupID' => $group->ID, 'readerID' => $reader->ID, 'spareID' => $spare->ID];
    }

    private function serveThroughClasses(): void
    {
        Config::modify()->merge(ResourceRegistry::class, 'served_classes', [
            [
                'class' => ThroughTeam::class,
                'module' => 'through-test',
                'name' => 'through-teams',
                'relations' => ['Players' => ['sort' => 'Sort']],
            ],
            ['class' => ThroughPlayer::class, 'module' => 'through-test', 'name' => 'through-players'],
            ['class' => ThroughSponsor::class, 'module' => 'through-test', 'name' => 'through-sponsors'],
            ['class' => GridTeam::class, 'module' => 'through-test', 'name' => 'grid-teams'],
        ]);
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
