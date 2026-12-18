<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use PHPUnit\Framework\Attributes\DataProvider;
use RuntimeException;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Dev\Probe\ProbeForm;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;
use SilverStripe\Security\Security;

class ProbePermissionTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected function setUp(): void
    {
        parent::setUp();
        foreach ([Member::class, Group::class, Permission::class] as $class) {
            foreach ($class::get() as $record) {
                $record->delete();
            }
        }
        Director::config()->set('rules', ['probe-permission-test' => ProbePermissionTestController::class]);
        Probe::startCollecting();
    }

    protected function tearDown(): void
    {
        Permission::observeChecks(null);
        Probe::stopCollecting();
        parent::tearDown();
    }

    private function requestLine(): array
    {
        $lines = array_values(array_filter(Probe::collected(), fn ($line) => $line['type'] === 'request'));
        $this->assertCount(1, $lines);
        return $lines[0];
    }

    private function createAdminMember(string $email): Member
    {
        $member = Member::create(['Email' => $email]);
        $member->write();
        $group = Group::create(['Title' => 'Probe permission test']);
        $group->write();
        Permission::grant($group->ID, 'ADMIN');
        $group->Members()->add($member);
        return $member;
    }

    public function testAdministratorRequestRecordsCmsAccessGranted(): void
    {
        $this->actAs('administrator');
        $response = $this->get('probe-permission-test/item');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertContains('CMS_ACCESS=yes', $this->requestLine()['notes']['permissions'] ?? []);
    }

    public function testRefusedCheckRecordsNo(): void
    {
        $this->actAs('no-permissions');
        $response = $this->get('probe-permission-test/item');
        $this->assertSame(403, $response->getStatusCode());
        $permissions = $this->requestLine()['notes']['permissions'] ?? [];
        $this->assertContains('CMS_ACCESS=no', $permissions);
        $this->assertNotContains('CMS_ACCESS=yes', $permissions);
    }

    public function testArrayOfCodesIsJoinedInTheOrderGiven(): void
    {
        $this->actAs('editor');
        $response = $this->get('probe-permission-test/both');
        $this->assertSame(200, $response->getStatusCode());
        $permissions = $this->requestLine()['notes']['permissions'] ?? [];
        $this->assertContains('CMS_ACCESS_CMSMain|EDIT_SITECONFIG=yes', $permissions);
    }

    public function testObserverGetsTheCodeAndTheResult(): void
    {
        $member = $this->createAdminMember('observer@example.com');
        $calls = [];
        Permission::observeChecks(function ($code, $result) use (&$calls) {
            $calls[] = [$code, $result];
        });
        $granted = Permission::checkMember($member, ['CMS_ACCESS_CMSMain']);
        $refused = Permission::checkMember(0, 'ADMIN');
        $this->assertTrue($granted);
        $this->assertFalse($refused);
        $this->assertSame([[['CMS_ACCESS_CMSMain'], true], ['ADMIN', false]], $calls);
    }

    public function testObserveChecksWithNullStopsTheCalls(): void
    {
        $member = $this->createAdminMember('observer@example.com');
        $calls = [];
        Permission::observeChecks(function ($code, $result) use (&$calls) {
            $calls[] = [$code, $result];
        });
        Permission::observeChecks(null);
        $result = Permission::checkMember($member, 'ADMIN');
        $this->assertTrue($result);
        $this->assertSame([], $calls);
    }

    public static function provideObserverIsClearedAfterTheRequest(): array
    {
        return [
            'ok' => ['url' => 'probe-permission-test/item'],
            'thrown' => ['url' => 'probe-permission-test/fail'],
        ];
    }

    #[DataProvider('provideObserverIsClearedAfterTheRequest')]
    public function testObserverIsClearedAfterTheRequest(string $url): void
    {
        $this->actAs('administrator');
        try {
            $this->get($url);
        } catch (RuntimeException) {
        }
        Probe::beginRequest(new HTTPRequest('GET', 'probe-after'));
        Permission::checkMember(Security::getCurrentUser(), 'ADMIN');
        Probe::endRequest(200);
        $isAfter = fn ($line) => ($line['route'] ?? '') === '/probe-after';
        $lines = array_values(array_filter(Probe::collected(), $isAfter));
        $this->assertCount(1, $lines);
        $this->assertArrayNotHasKey('permissions', $lines[0]['notes'] ?? []);
    }

    public function testFormsBuiltInARequestAreRecordedInBuildOrder(): void
    {
        $this->actAs('administrator');
        $response = $this->get('probe-permission-test/forms');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame(['ProbeFirstForm', 'ProbeSecondForm'], $this->requestLine()['notes']['forms'] ?? null);
    }

    public function testFormCreateGivesAProbeFormAndWritesNothingOutsideARequest(): void
    {
        $form = Form::create(null, 'OutsideForm', FieldList::create(), FieldList::create());
        $this->assertInstanceOf(ProbeForm::class, $form);
        $this->assertSame('OutsideForm', $form->getName());
        $this->assertSame([], Probe::collected());
    }

    public static function provideMemberRoleIsRecorded(): array
    {
        return [
            'administrator' => ['role' => 'administrator'],
            'editor' => ['role' => 'editor'],
            'viewer' => ['role' => 'viewer'],
            'no-permissions' => ['role' => 'no-permissions'],
        ];
    }

    #[DataProvider('provideMemberRoleIsRecorded')]
    public function testMemberRoleIsRecorded(string $role): void
    {
        $this->actAs($role);
        $this->get('probe-permission-test/item');
        $this->assertSame($role, $this->requestLine()['role'] ?? null);
    }

    public function testHeaderWinsOverTheMember(): void
    {
        $this->actAs('editor');
        $this->get('probe-permission-test/item', null, ['X-Jig-Role' => 'viewer']);
        $this->assertSame('viewer', $this->requestLine()['role'] ?? null);
    }

    public function testMemberWithTheAnonymousHeaderGetsAnonymous(): void
    {
        $this->actAs('no-permissions');
        $response = $this->get('probe-permission-test/item', null, ['X-Jig-Role' => 'anonymous']);
        $this->assertSame(403, $response->getStatusCode());
        $this->assertSame('anonymous', $this->requestLine()['role'] ?? null);
    }

    public function testMemberOutsideTheMapGetsTheHeaderRole(): void
    {
        $this->logInAs($this->createAdminMember('someone@example.com'));
        $response = $this->get('probe-permission-test/item', null, ['X-Jig-Role' => 'administrator']);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('administrator', $this->requestLine()['role'] ?? null);
    }

    public function testMemberOutsideTheMapWithNoHeaderHasNoRole(): void
    {
        $this->logInAs($this->createAdminMember('someone@example.com'));
        $response = $this->get('probe-permission-test/item');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertArrayNotHasKey('role', $this->requestLine());
    }

    public static function provideHeaderWithoutMemberIsTheRole(): array
    {
        return [
            'administrator' => ['role' => 'administrator'],
            'editor' => ['role' => 'editor'],
            'viewer' => ['role' => 'viewer'],
            'no-permissions' => ['role' => 'no-permissions'],
        ];
    }

    #[DataProvider('provideHeaderWithoutMemberIsTheRole')]
    public function testHeaderWithoutMemberIsTheRole(string $role): void
    {
        $this->actAs('anonymous');
        $response = $this->get('probe-permission-test/item', null, ['X-Jig-Role' => $role]);
        $this->assertSame(403, $response->getStatusCode());
        $this->assertSame($role, $this->requestLine()['role'] ?? null);
    }

    public function testAnonymousHeaderWithoutMemberGivesAnonymous(): void
    {
        $this->actAs('anonymous');
        $response = $this->get('probe-permission-test/item', null, ['X-Jig-Role' => 'anonymous']);
        $this->assertSame(403, $response->getStatusCode());
        $this->assertSame('anonymous', $this->requestLine()['role'] ?? null);
    }

    public function testRoleMapIsConfig(): void
    {
        Probe::config()->set('role_emails', ['someone@example.com' => 'viewer']);
        $member = Member::create(['Email' => 'someone@example.com']);
        $member->write();
        $this->logInAs($member);
        $this->get('probe-permission-test/item');
        $this->assertSame('viewer', $this->requestLine()['role'] ?? null);
    }

    public function testRoleMapHoldsTheFourJigEmails(): void
    {
        $this->assertSame(
            [
                'jig-admin@example.com' => 'administrator',
                'jig-editor@example.com' => 'editor',
                'jig-viewer@example.com' => 'viewer',
                'jig-none@example.com' => 'no-permissions',
            ],
            Probe::config()->get('role_emails')
        );
    }
}
