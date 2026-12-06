<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\ORM\FieldType\DBDatetime;
use SilverStripe\Security\Member;
use SilverStripe\SessionManager\Models\LoginSession;

class SessionManagerApiTest extends ApiTestCase
{
    private int $adminID = 0;

    private int $editorID = 0;

    private string $adminHash = '';

    private LoginSession $adminSessionA;

    private LoginSession $adminSessionB;

    private LoginSession $editorSession;

    protected function setUp(): void
    {
        parent::setUp();
        $admin = Member::get()->filter('Email', 'admin@example.com')->first();
        $editor = Member::get()->filter('Email', 'editor@example.com')->first();
        $admin->Password = 'Api-Test-Password-1';
        $admin->write();
        $this->adminID = $admin->ID;
        $this->editorID = $editor->ID;
        $this->adminHash = (string) Member::get()->byID($this->adminID)->Password;
        $this->assertNotSame('', $this->adminHash);
        $this->adminSessionA = $this->createSession($this->adminID);
        $this->adminSessionB = $this->createSession($this->adminID);
        $this->editorSession = $this->createSession($this->editorID);
    }

    public function testMemberSchemaHoldsSessionLayoutEntry(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("framework/members/{$this->adminID}/schema", [], ['X-Formschema-Request' => 'schema']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $fields = $this->findFields($body['schema']['fields'] ?? [], 'LoginSessions');
        $this->assertCount(1, $fields);
        $this->assertSame('Structural', $fields[0]['schemaType'] ?? null);
        $this->assertSame(['member' => $this->adminID], $fields[0]['data']['layout'] ?? null);
        $record = $this->apiGet("framework/members/{$this->adminID}");
        $this->assertSame(200, $record->getStatusCode());
        $this->assertArrayNotHasKey('LoginSessions', $this->decode($record));
    }

    public function testSessionLayoutEntryIsLeftOutOfAnotherMembersForm(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet("framework/members/{$this->editorID}/schema", [], ['X-Formschema-Request' => 'schema']);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertCount(0, $this->findFields($body['schema']['fields'] ?? [], 'LoginSessions'));
    }

    public function testPatchNamingLayoutEntryIsRefused(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $response = $this->apiPatch("framework/members/{$this->adminID}", ['FirstName' => 'Changed', 'LoginSessions' => []]);
        $this->assertApiError($response, 422, 'field_not_writable', 'LoginSessions');
        $this->assertSame('admin', Member::get()->byID($this->adminID)->FirstName);
        $this->assertNotNull(LoginSession::get()->byID($this->adminSessionA->ID));
        $this->assertNotNull(LoginSession::get()->byID($this->adminSessionB->ID));
    }

    public function testMemberRecordNeverCarriesPasswordHash(): void
    {
        $this->actAs('admin');
        $this->activateSudoMode();
        $record = $this->apiGet("framework/members/{$this->adminID}");
        $this->assertSame(200, $record->getStatusCode());
        $this->assertArrayNotHasKey('Password', $this->decode($record));
        $this->assertStringNotContainsString($this->adminHash, $record->getBody());
        $schema = $this->apiGet("framework/members/{$this->adminID}/schema", [], ['X-Formschema-Request' => 'schema,state']);
        $this->assertSame(200, $schema->getStatusCode());
        $this->assertStringNotContainsString($this->adminHash, $schema->getBody());
        $patch = $this->apiPatch("framework/members/{$this->adminID}", ['Password' => 'Another-Password-2']);
        $this->assertApiError($patch, 422, 'field_not_writable', 'Password');
        $this->assertSame($this->adminHash, (string) Member::get()->byID($this->adminID)->Password);
    }

    public function testMemberWithoutSecuritySectionCodeCannotReadOwnRecord(): void
    {
        $this->actAs('admin');
        $this->assertSame(200, $this->apiGet("framework/members/{$this->editorID}")->getStatusCode());
        $this->actAs('editor');
        $this->assertApiError($this->apiGet("framework/members/{$this->editorID}"), 404, 'not_found');
    }

    public function testAdminListsOwnSessions(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('session-manager/login-sessions', ['filter' => ['MemberID' => $this->adminID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertIsArray($body['items'] ?? null);
        $ids = array_column($body['items'], 'ID');
        $this->assertContains($this->adminSessionA->ID, $ids);
        $this->assertContains($this->adminSessionB->ID, $ids);
        $this->assertNotContains($this->editorSession->ID, $ids);
    }

    public function testAdminListingAnotherMembersSessionsGetsEmptyList(): void
    {
        $this->actAs('admin');
        $response = $this->apiGet('session-manager/login-sessions', ['filter' => ['MemberID' => $this->editorID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame([], $body['items'] ?? null);
    }

    public function testMemberListsOwnSessions(): void
    {
        $this->actAs('editor');
        $response = $this->apiGet('session-manager/login-sessions', ['filter' => ['MemberID' => $this->editorID]]);
        $body = $this->decode($response);
        $this->assertSame(200, $response->getStatusCode());
        $ids = array_column($body['items'] ?? [], 'ID');
        $this->assertContains($this->editorSession->ID, $ids);
        $this->assertNotContains($this->adminSessionA->ID, $ids);
        $this->assertNotContains($this->adminSessionB->ID, $ids);
    }

    public function testDeletingAnotherMembersOrMissingSessionGivesSame404(): void
    {
        $this->actAs('editor');
        $missingID = LoginSession::get()->max('ID') + 1000;
        $own = $this->apiDelete("session-manager/login-sessions/{$this->editorSession->ID}");
        $this->assertSame(204, $own->getStatusCode());
        $first = $this->apiDelete("session-manager/login-sessions/{$this->adminSessionA->ID}");
        $second = $this->apiDelete("session-manager/login-sessions/$missingID");
        $this->assertApiError($first, 404, 'not_found');
        $this->assertApiError($second, 404, 'not_found');
        $this->assertSame($first->getBody(), $second->getBody());
        $this->assertNotNull(LoginSession::get()->byID($this->adminSessionA->ID));
    }

    public function testAdminDeletesOwnSession(): void
    {
        $this->actAs('admin');
        $response = $this->apiDelete("session-manager/login-sessions/{$this->adminSessionA->ID}");
        $this->assertSame(204, $response->getStatusCode());
        $this->assertSame('', $response->getBody());
        $this->assertNull(LoginSession::get()->byID($this->adminSessionA->ID));
        $this->assertNotNull(LoginSession::get()->byID($this->adminSessionB->ID));
        $list = $this->apiGet('session-manager/login-sessions', ['filter' => ['MemberID' => $this->adminID]]);
        $this->assertSame(200, $list->getStatusCode());
        $this->assertNotContains($this->adminSessionA->ID, array_column($this->decode($list)['items'] ?? [], 'ID'));
    }

    public function testDeleteWithoutCsrfHeaderRemovesNothing(): void
    {
        $this->actAs('admin');
        $refused = $this->apiDelete("session-manager/login-sessions/{$this->adminSessionA->ID}", false);
        $this->assertApiError($refused, 403, 'invalid_csrf_token');
        $this->assertNotNull(LoginSession::get()->byID($this->adminSessionA->ID));
        $accepted = $this->apiDelete("session-manager/login-sessions/{$this->adminSessionA->ID}");
        $this->assertSame(204, $accepted->getStatusCode());
    }

    private function createSession(int $memberID): LoginSession
    {
        $session = LoginSession::create([
            'MemberID' => $memberID,
            'LastAccessed' => DBDatetime::now()->Rfc2822(),
            'Persistent' => 1,
            'IPAddress' => '192.0.2.1',
            'UserAgent' => 'Mozilla/5.0 (X11; Linux x86_64) Firefox/120.0',
        ]);
        $session->write();
        return $session;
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
