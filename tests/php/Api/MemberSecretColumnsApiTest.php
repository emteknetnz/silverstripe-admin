<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Security\Member;

class MemberSecretColumnsApiTest extends ApiTestCase
{
    public function testSecretColumnsAreRefusedInFilterAndSort(): void
    {
        $this->actAs('admin');
        $hash = (string) Member::get()->filter('Email', 'admin@example.com')->first()->Password;
        $this->assertSame(200, $this->apiGet('framework/members')->getStatusCode());
        $filter = $this->apiGet('framework/members', ['filter' => ['Password:StartsWith' => substr($hash, 0, 10)]]);
        $this->assertApiError($filter, 400, 'invalid_filter');
        $salt = $this->apiGet('framework/members', ['filter' => ['Salt:PartialMatch' => 'a']]);
        $this->assertApiError($salt, 400, 'invalid_filter');
        $this->assertApiError($this->apiGet('framework/members', ['sort' => 'Password']), 400, 'invalid_sort');
        $this->assertApiError($this->apiGet('framework/members', ['sort' => '-TempIDHash']), 400, 'invalid_sort');
    }
}
