<?php

namespace SilverStripe\Admin\Tests;

use SilverStripe\Admin\LeftAndMain;
use SilverStripe\Admin\Tests\SingleRecordAdminTest\TestAdmin;
use SilverStripe\Dev\SapphireTest;
use SilverStripe\SiteConfig\SiteConfigLeftAndMain;

class SingleRecordAdminTest extends SapphireTest
{
    public function testProvidePermissionsSkipsConfiguredClass(): void
    {
        SiteConfigLeftAndMain::config()->set('required_permission_codes', []);
        SiteConfigLeftAndMain::config()->set('skip_permission_generation', true);
        $permissions = LeftAndMain::singleton()->providePermissions();
        $this->assertArrayNotHasKey('CMS_ACCESS_' . SiteConfigLeftAndMain::class, $permissions);
        $this->assertArrayHasKey('CMS_ACCESS_LeftAndMain', $permissions);
    }

    public function testProvidePermissionsIncludesClassWhenNotSkipped(): void
    {
        SiteConfigLeftAndMain::config()->set('required_permission_codes', []);
        SiteConfigLeftAndMain::config()->set('skip_permission_generation', false);
        $permissions = LeftAndMain::singleton()->providePermissions();
        $code = 'CMS_ACCESS_' . SiteConfigLeftAndMain::class;
        $this->assertSame($code, SiteConfigLeftAndMain::getRequiredPermissions());
        $this->assertSame(['name' => "Access to 'Settings' section", 'category' => 'CMS Access'], $permissions[$code]);
    }

    public function testProvidePermissionsSkipsATestOnlyClass(): void
    {
        TestAdmin::config()->set('skip_permission_generation', false);
        $permissions = LeftAndMain::singleton()->providePermissions();
        $code = 'CMS_ACCESS_' . TestAdmin::class;
        $this->assertSame($code, TestAdmin::getRequiredPermissions());
        $this->assertArrayNotHasKey($code, $permissions);
    }
}
