<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\Queries\SQLSelect;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

class GroupMembersTest extends SecurityApiTestCase
{
    private function memberLinks(Group $group, Member $member): int
    {
        $component = DataObject::getSchema()->manyManyComponent(Group::class, 'Members');
        return SQLSelect::create('*', '"' . $component['join'] . '"', [
            '"' . $component['parentField'] . '" = ?' => $group->ID,
            '"' . $component['childField'] . '" = ?' => $member->ID,
        ])->execute()->numRecords();
    }

    public function testMembersOfAGroupAreItsDirectMembers(): void
    {
        $this->plainGroup->DirectMembers()->add($this->plain);
        $childGroup = $this->createGroup('Child Group', [], $this->plainGroup);
        $childMember = Member::create(['FirstName' => 'Child', 'Email' => 'child@example.com']);
        $childMember->write();
        $childGroup->Members()->add($childMember);
        $this->logInAsRole('clerk');
        $response = $this->sendToResource('GET', "groups/{$this->plainGroup->ID}/members", null, 'paged-list');
        $this->assertStatus(200, $response);
        $body = $this->decode($response);
        $this->assertSame([(int) $this->plain->ID], array_column($body['items'], 'ID'));
        $this->assertSame(1, $body['total']);
    }

    public function testUserWhoCanViewGroupsButNotMembersGetsForbiddenOnTheMemberList(): void
    {
        $granter = $this->createMemberInGroup('granter@example.com', ['SITETREE_GRANT_ACCESS']);
        $this->logInAs($granter);
        $response = $this->sendToResource('GET', "groups/{$this->plainGroup->ID}/members", null, 'paged-list');
        $this->assertSingleError(403, 'forbidden', $response);
    }

    public function testLinkIsIdempotentAndUnlinkKeepsTheMember(): void
    {
        $this->logInAsRole('clerk');
        $this->activateSudoMode();
        $url = "groups/{$this->plainGroup->ID}/members/{$this->plain->ID}";
        $this->assertStatus(204, $this->sendToResource('PUT', $url));
        $this->assertStatus(204, $this->sendToResource('PUT', $url));
        $this->assertSame(1, $this->memberLinks($this->plainGroup, $this->plain));
        $this->assertStatus(204, $this->sendToResource('DELETE', $url));
        $this->assertSame(0, $this->memberLinks($this->plainGroup, $this->plain));
        $this->assertNotNull(Member::get()->byID($this->plain->ID));
    }

    public function testMemberWithoutAdminCannotJoinOrLeaveAGroupThatHoldsAdmin(): void
    {
        $clerk = $this->logInAsRole('clerk');
        $this->activateSudoMode();
        $response = $this->sendToResource('PUT', "groups/{$this->bossGroup->ID}/members/{$clerk->ID}");
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertSame(0, $this->memberLinks($this->bossGroup, $clerk));
        $this->assertFalse(Permission::checkMember(Member::get()->byID($clerk->ID), 'ADMIN'));
        $response = $this->sendToResource('DELETE', "groups/{$this->bossGroup->ID}/members/{$this->boss->ID}");
        $this->assertSingleError(403, 'forbidden', $response);
        $this->assertSame(1, $this->memberLinks($this->bossGroup, $this->boss));
    }

    public function testMemberLinkNeedsSudoModeAndAMissingMemberIsNotFound(): void
    {
        $this->logInAsRole('administrator');
        $response = $this->sendToResource('PUT', "groups/{$this->plainGroup->ID}/members/{$this->plain->ID}");
        $this->assertSingleError(403, 'sudo_required', $response);
        $this->assertSame(0, $this->memberLinks($this->plainGroup, $this->plain));
        $this->activateSudoMode();
        $response = $this->sendToResource('PUT', "groups/{$this->plainGroup->ID}/members/999999");
        $this->assertSingleError(404, 'not_found', $response);
    }
}
