<?php

namespace SilverStripe\Admin\Tests;

use SilverStripe\Dev\FunctionalTest;

class AdminRootControllerTest extends FunctionalTest
{
    protected $usesDatabase = true;

    protected $autoFollowRedirection = false;

    private const SHELL_MARKER = 'id="ss-boot"';

    public function testShellPageOutsideLegacyRouting(): void
    {
        $this->logInWithPermission('ADMIN');
        $response = $this->get('admin/sudomode/check');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringContainsString(self::SHELL_MARKER, $response->getBody());
    }
}
