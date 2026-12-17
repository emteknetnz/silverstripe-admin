<?php

namespace SilverStripe\Admin\Tests\Contract;

use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Admin\Tests\Checks\TableChecksums;
use SilverStripe\Admin\Tests\Dev\Probe\ProbeLogAssertions;
use InvalidArgumentException;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Dev\FunctionalTest;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

abstract class ApiTestCase extends FunctionalTest
{
    use ContractAssertions;
    use ProbeLogAssertions;

    /**
     * Copied from app/src/Jig/JigUsers.php, which admin may not use
     */
    private const ROLE_EMAILS = [
        'administrator' => 'jig-admin@example.com',
        'editor' => 'jig-editor@example.com',
        'viewer' => 'jig-viewer@example.com',
        'no-permissions' => 'jig-none@example.com',
    ];

    /**
     * Copied from app/src/Jig/JigUsers.php, which admin may not use
     */
    private const ROLE_PERMISSIONS = [
        'administrator' => ['ADMIN'],
        'editor' => [
            'CMS_ACCESS_CMSMain',
            'CMS_ACCESS_AssetAdmin',
            'CMS_ACCESS_ReportAdmin',
            'CMS_ACCESS_ProductAdmin',
            'PRODUCT_EDIT',
            'SITETREE_REORGANISE',
            'EDIT_SITECONFIG',
        ],
        'viewer' => [
            'CMS_ACCESS_CMSMain',
            'CMS_ACCESS_AssetAdmin',
            'CMS_ACCESS_ReportAdmin',
            'CMS_ACCESS_ProductAdmin',
        ],
        'no-permissions' => [],
    ];

    private string $role = '';

    /**
     * @var array<string, Member>
     */
    private array $roleMembers = [];

    protected function actAs(string $role): void
    {
        if ($role !== 'anonymous' && !isset(ApiTestCase::ROLE_PERMISSIONS[$role])) {
            throw new InvalidArgumentException("Unknown role \"$role\"");
        }
        $this->role = $role;
        if ($role === 'anonymous') {
            $this->logOut();
            return;
        }
        if (!isset($this->roleMembers[$role])) {
            $member = Member::create(['Email' => ApiTestCase::ROLE_EMAILS[$role]]);
            $member->write();
            $permissions = ApiTestCase::ROLE_PERMISSIONS[$role];
            if ($permissions) {
                $group = Group::create(['Title' => "Jig $role"]);
                $group->write();
                foreach ($permissions as $code) {
                    Permission::grant($group->ID, $code);
                }
                $group->Members()->add($member);
            }
            $this->roleMembers[$role] = $member;
        }
        $this->logInAs($this->roleMembers[$role]);
    }

    /**
     * A test run's manifest holds the TestOnly subclasses that other tests declare, so a real entry would see several
     * creatable classes. Each entry of the given classes (every entry when none is given) keeps its place and gains an
     * exclude for them.
     */
    protected function excludeTestOnlySubclasses(string ...$classNames): void
    {
        $entries = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($entries as $index => $entry) {
            if ($classNames && !in_array($entry['class'], $classNames, true)) {
                continue;
            }
            $testOnly = array_filter(
                ClassInfo::subclassesFor($entry['class'], false),
                fn (string $class) => is_a($class, TestOnly::class, true)
            );
            $entries[$index]['exclude'] = array_values(array_unique(array_merge($entry['exclude'] ?? [], $testOnly)));
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $entries);
    }

    protected function assertStatus(int $expected, HTTPResponse $response, string $message = ''): void
    {
        $actual = $response->getStatusCode();
        if ($actual === $expected) {
            $this->addToAssertionCount(1);
            return;
        }
        $id = $response->getHeader('X-Request-Id');
        $summary = 'none';
        $details = [];
        foreach (Probe::collected() as $line) {
            if ($id === null || ($line['rid'] ?? null) !== $id) {
                continue;
            }
            if ($line['type'] === 'request') {
                $summary = json_encode($line, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
            } elseif (in_array($line['type'], ['exception', 'log'], true)) {
                $details[] = json_encode($line, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
            }
        }
        $lines = $message === '' ? [] : [$message];
        $lines[] = "Expected status $expected, got $actual";
        $lines[] = 'Request ID: ' . ($id ?? 'none');
        $lines[] = 'Body: ' . mb_substr((string) $response->getBody(), 0, 2000);
        $lines[] = 'Probe summary: ' . $summary;
        $this->fail(implode("\n", array_merge($lines, $details)));
    }

    protected function apiRequest(
        string $method,
        string $url,
        string $schema,
        array|object|string|null $body = null,
        array $headers = [],
        ?string $fixture = null,
        bool $writesLive = false
    ): HTTPResponse {
        $headers = array_merge(['Content-Type' => 'application/json', 'Accept' => 'application/json'], $headers);
        if ($this->role !== '') {
            $headers['X-Jig-Role'] = $this->role;
        }
        $json = $body === null ? null : json_encode($body);
        $checkTables = !in_array($method, ['GET', 'HEAD'], true) && !Sabotage::isOn('table-check');
        $liveBefore = $checkTables ? TableChecksums::of(TableChecksums::liveTables()) : [];
        $response = $this->mainSession->sendRequest($method, $url, [], $headers, null, $json);
        if ($checkTables && !$writesLive) {
            $changed = array_keys(array_diff_assoc(TableChecksums::of(TableChecksums::liveTables()), $liveBefore));
            if ($changed) {
                $this->fail("$method $url changed $changed[0] without declaring that it writes the live stage");
            }
        }
        if ($response->getStatusCode() === 204) {
            return $response;
        }
        if ($response->getStatusCode() < 400 && str_starts_with((string) $response->getHeader('Content-Disposition'), 'attachment')) {
            // A file has no JSON body, so the schema of its route holds its errors only
            return $response;
        }
        $responseBody = (string) $response->getBody();
        json_decode($responseBody);
        $this->assertSame(JSON_ERROR_NONE, json_last_error(), "The response body of $method $url is not JSON");
        $this->assertMatchesContract($responseBody, $response->getStatusCode() >= 400 ? 'error' : $schema);
        if ($fixture !== null) {
            $this->recordContractFixture($responseBody, $schema, $fixture);
        }
        return $response;
    }

    protected function apiGet(string $url, string $schema): HTTPResponse
    {
        return $this->apiRequest('GET', $url, $schema);
    }

    protected function apiPost(
        string $url,
        string $schema,
        array|object|string|null $body = null,
        bool $writesLive = false
    ): HTTPResponse {
        return $this->apiRequest('POST', $url, $schema, $body, writesLive: $writesLive);
    }

    protected function apiPatch(
        string $url,
        string $schema,
        array|object|string|null $body = null,
        bool $writesLive = false
    ): HTTPResponse {
        return $this->apiRequest('PATCH', $url, $schema, $body, writesLive: $writesLive);
    }

    protected function apiPut(
        string $url,
        string $schema,
        array|object|string|null $body = null,
        bool $writesLive = false
    ): HTTPResponse {
        return $this->apiRequest('PUT', $url, $schema, $body, writesLive: $writesLive);
    }

    protected function apiDelete(string $url, string $schema, bool $writesLive = false): HTTPResponse
    {
        return $this->apiRequest('DELETE', $url, $schema, writesLive: $writesLive);
    }
}
