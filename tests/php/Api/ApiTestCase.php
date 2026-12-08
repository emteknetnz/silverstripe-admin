<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Dev\FunctionalTest;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;
use SilverStripe\SiteConfig\SiteConfig;

abstract class ApiTestCase extends FunctionalTest
{
    private const ROLE_PERMISSIONS = [
        'admin' => ['ADMIN'],
        'editor' => [
            'CMS_ACCESS_CMSMain',
            'SITETREE_REORGANISE',
            'SITETREE_GRANT_ACCESS',
            'CMS_ACCESS_ReportAdmin',
            'CMS_ACCESS_AssetAdmin',
        ],
        'viewer' => ['CMS_ACCESS_CMSMain'],
        'none' => [],
    ];

    protected $usesDatabase = true;

    private array $members = [];

    private array $groups = [];

    protected function setUp(): void
    {
        parent::setUp();
        // Only an ADMIN user can add a member to a group that holds ADMIN, so the admin role would have no groups
        $this->logInWithPermission('ADMIN');
        foreach (ApiTestCase::ROLE_PERMISSIONS as $role => $codes) {
            $group = Group::create(['Title' => "api-$role"]);
            $group->write();
            foreach ($codes as $code) {
                Permission::grant($group->ID, $code);
            }
            $member = Member::create(['FirstName' => $role, 'Email' => "$role@example.com"]);
            $member->write();
            $member->Groups()->add($group);
            $this->groups[$role] = $group;
            $this->members[$role] = $member;
        }
        $siteConfig = SiteConfig::current_site_config();
        $siteConfig->CanEditType = 'OnlyTheseUsers';
        $siteConfig->write();
        $siteConfig->EditorGroups()->setByIDList([$this->groups['editor']->ID]);
        $this->logOut();
    }

    protected function actAs(string $role): void
    {
        $this->logInAs($this->members[$role]);
    }

    protected function activateSudoMode(): void
    {
        Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
    }

    protected function loginAnonymously(): void
    {
        $this->logOut();
    }

    protected function apiGet(string $path, array $query = [], array $headers = []): HTTPResponse
    {
        $url = $this->createApiUrl($path, $query);
        return $this->get($url, null, $headers);
    }

    protected function apiPost(string $path, array|object $body, bool $withToken = true, array $headers = []): HTTPResponse
    {
        return $this->sendApiRequest('POST', $path, $body, $withToken, $headers);
    }

    protected function apiPut(string $path, array|object|null $body = null, bool $withToken = true, array $headers = []): HTTPResponse
    {
        return $this->sendApiRequest('PUT', $path, $body, $withToken, $headers);
    }

    protected function apiPatch(string $path, array|object $body, bool $withToken = true, array $headers = []): HTTPResponse
    {
        return $this->sendApiRequest('PATCH', $path, $body, $withToken, $headers);
    }

    protected function apiDelete(string $path, bool $withToken = true, array $headers = []): HTTPResponse
    {
        return $this->sendApiRequest('DELETE', $path, null, $withToken, $headers);
    }

    protected function assertApiError(HTTPResponse $response, int $status, string $code, ?string $field = null): void
    {
        $this->assertSame($status, $response->getStatusCode());
        $body = json_decode($response->getBody(), true);
        $this->assertIsArray($body);
        $this->assertSame('error', $body['status'] ?? null);
        $error = $body['errors'][0] ?? [];
        $this->assertSame($code, $error['code'] ?? null);
        if ($field !== null) {
            $this->assertSame($field, $error['field'] ?? null);
        }
    }

    private function createApiUrl(string $path, array $query): string
    {
        $url = 'admin/api' . ($path === '' ? '' : '/' . ltrim($path, '/'));
        return $query ? $url . '?' . http_build_query($query) : $url;
    }

    private function sendApiRequest(string $method, string $path, array|object|null $body, bool $withToken, array $extraHeaders = []): HTTPResponse
    {
        $headers = ['Content-Type' => 'application/json', 'Accept' => 'application/json'];
        if ($withToken) {
            $root = json_decode($this->apiGet('')->getBody(), true);
            $headers['X-SecurityID'] = $root['securityID'] ?? '';
        }
        $headers = array_merge($headers, $extraHeaders);
        $json = $body === null ? null : json_encode($body);
        return $this->mainSession->sendRequest($method, $this->createApiUrl($path, []), [], $headers, null, $json);
    }
}
