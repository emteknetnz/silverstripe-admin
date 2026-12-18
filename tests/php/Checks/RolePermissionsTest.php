<?php

namespace SilverStripe\Admin\Tests\Checks;

use InvalidArgumentException;
use ReflectionProperty;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Core\Config\Config;
use SilverStripe\Security\Permission;
use SilverStripe\Security\Security;

class RolePermissionsTest extends ApiTestCase
{
    protected $usesDatabase = true;

    public function testTheDefaultRolePermissionsAreTheCoreRoleMap(): void
    {
        $default = (new ReflectionProperty(ApiRoutes::class, 'role_permissions'))->getDefaultValue();
        $this->assertSame([
            'administrator' => ['ADMIN'],
            'editor' => [
                'CMS_ACCESS_CMSMain',
                'CMS_ACCESS_AssetAdmin',
                'CMS_ACCESS_ReportAdmin',
                'SITETREE_REORGANISE',
                'EDIT_SITECONFIG',
            ],
            'viewer' => [
                'CMS_ACCESS_CMSMain',
                'CMS_ACCESS_AssetAdmin',
                'CMS_ACCESS_ReportAdmin',
            ],
            'no-permissions' => [],
        ], $default);
    }

    public function testActAsGrantsTheCodesTheConfigGivesARole(): void
    {
        Config::modify()->merge(ApiRoutes::class, 'role_permissions', ['viewer' => ['CMS_ACCESS_SecurityAdmin']]);
        $this->actAs('viewer');
        $this->assertTrue((bool) Permission::check('CMS_ACCESS_SecurityAdmin'));
        $this->assertTrue((bool) Permission::check('CMS_ACCESS_CMSMain'));
        $this->assertFalse((bool) Permission::check('EDIT_SITECONFIG'));
    }

    public function testARoleTheConfigDoesNotListIsUnknownToActAs(): void
    {
        Config::modify()->set(ApiRoutes::class, 'role_permissions', [
            'administrator' => ['ADMIN'],
            'viewer' => ['CMS_ACCESS_CMSMain'],
        ]);
        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('Unknown role "editor"');
        $this->actAs('editor');
    }

    public function testAnUnknownRoleStillThrows(): void
    {
        $this->expectException(InvalidArgumentException::class);
        $this->expectExceptionMessage('Unknown role "superuser"');
        $this->actAs('superuser');
    }

    public function testAnonymousStillLogsOut(): void
    {
        $this->actAs('administrator');
        $this->actAs('anonymous');
        $this->assertNull(Security::getCurrentUser());
    }
}
