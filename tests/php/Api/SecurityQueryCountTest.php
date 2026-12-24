<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\ApiToken;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\PickerOptionsTest\PickerGroupRecord;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;
use SilverStripe\Security\PermissionRole;
use SilverStripe\Security\PermissionRoleCode;

class SecurityQueryCountTest extends SecurityApiTestCase
{
    protected static $extra_dataobjects = [
        PickerGroupRecord::class,
    ];

    private int $created = 0;

    private PickerGroupRecord $pickerRecord;

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->merge(ResourceRegistry::class, 'served_classes', [
            ['class' => PickerGroupRecord::class, 'module' => 'picker-test', 'name' => 'group-records'],
        ]);
        $this->pickerRecord = PickerGroupRecord::create(['Title' => 'Open']);
        $this->pickerRecord->write();
    }

    private function createRows(string $kind, int $count): void
    {
        for ($i = 0; $i < $count; $i++) {
            $number = ++$this->created;
            if ($kind === 'members') {
                $member = Member::create(['FirstName' => "Row $number", 'Email' => "row$number@example.com"]);
                $member->write();
                $this->plainGroup->Members()->add($member);
            } elseif ($kind === 'permission-roles') {
                $role = PermissionRole::create(['Title' => "Row $number"]);
                $role->write();
                PermissionRoleCode::create(['RoleID' => $role->ID, 'Code' => 'CMS_ACCESS_CMSMain'])->write();
            } elseif ($kind === 'tokens') {
                ApiToken::create([
                    'MemberID' => $this->actor->ID,
                    'Name' => "Row $number",
                    'SecretHash' => hash('sha256', "secret $number"),
                    'Expires' => '2099-01-01 00:00:00',
                ])->write();
            } else {
                $group = Group::create(['Title' => "Picker $number", 'ParentID' => $this->plainGroup->ID]);
                $group->write();
                Permission::grant($group->ID, 'CMS_ACCESS_CMSMain');
            }
        }
    }

    private function queryCountOf(HTTPResponse $response): int
    {
        $id = $response->getHeader('X-Request-Id');
        foreach (Probe::collected() as $line) {
            if ($line['type'] === 'request' && ($line['rid'] ?? null) === $id) {
                return $line['queryCount'];
            }
        }
        $this->fail("No request line in the probe for request $id");
    }

    private function readCounted(string $url, string $schema): array
    {
        $response = $this->send('GET', $url, null, $schema);
        $this->assertStatus(200, $response);
        return [$this->decode($response), $this->queryCountOf($response)];
    }

    public static function provideQueryCountDoesNotGrowWithRows(): array
    {
        return [
            'members' => [
                'kind' => 'members',
                'url' => SecurityApiTestCase::ROOT . 'members',
                'schema' => 'paged-list',
            ],
            'groups' => [
                'kind' => 'groups',
                'url' => SecurityApiTestCase::ROOT . 'groups',
                'schema' => 'paged-list',
            ],
            'permission roles' => [
                'kind' => 'permission-roles',
                'url' => SecurityApiTestCase::ROOT . 'permission-roles',
                'schema' => 'paged-list',
            ],
            'picker candidates of a group picker' => [
                'kind' => 'groups',
                'url' => SecurityApiTestCase::ROOT . 'groups?context[record]=picker-test/group-records/{record}&context[relation]=Group',
                'schema' => 'candidate-list',
            ],
            'tokens' => [
                'kind' => 'tokens',
                'url' => SecurityApiTestCase::ROOT . 'tokens',
                'schema' => 'api-token-list',
            ],
        ];
    }

    #[DataProvider('provideQueryCountDoesNotGrowWithRows')]
    public function testQueryCountDoesNotGrowWithRows(string $kind, string $url, string $schema): void
    {
        $this->logInAsRole('administrator');
        $url = str_replace('{record}', (string) $this->pickerRecord->ID, $url);
        $this->createRows($kind, 2);
        // Writing rows clears the member's permission cache, so a first read refills it before the counted one
        $this->readCounted($url, $schema);
        [$small, $smallCount] = $this->readCounted($url, $schema);
        $this->createRows($kind, 8);
        $this->readCounted($url, $schema);
        [$large, $largeCount] = $this->readCounted($url, $schema);
        $this->assertGreaterThan(0, $smallCount);
        $this->assertGreaterThan(count($small['items']), count($large['items']));
        $this->assertSame($smallCount, $largeCount);
    }
}
