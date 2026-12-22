<?php

namespace SilverStripe\Admin\Tests;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\AdminController;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\AdminShellController;
use SilverStripe\Admin\LeftAndMain;
use SilverStripe\Control\Director;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\FunctionalTest;
use SilverStripe\Dev\TestOnly;

class AdminRoutesTest extends FunctionalTest
{
    protected $usesDatabase = true;

    protected $autoFollowRedirection = false;

    public function testAdminDirectorRulesGoToTheRoot(): void
    {
        $rules = Director::config()->get('rules');
        $this->assertSame(AdminRootController::class, $rules['admin']);
        foreach ($rules as $pattern => $target) {
            $pattern = (string) $pattern;
            if ($pattern !== 'admin' && !str_starts_with($pattern, 'admin/')) {
                continue;
            }
            if (is_string($target) && str_starts_with($target, '->')) {
                continue;
            }
            $this->assertSame(AdminRootController::class, $target);
        }
    }

    public function testNoAdminControllerDeclaresActions(): void
    {
        $classes = array_filter(
            ClassInfo::subclassesFor(AdminController::class),
            fn (string $class) => $class !== AdminShellController::class && !is_subclass_of($class, TestOnly::class)
        );
        $this->assertContains(LeftAndMain::class, $classes);
        foreach ($classes as $class) {
            foreach (['allowed_actions', 'url_handlers'] as $key) {
                $value = Config::inst()->get($class, $key, Config::UNINHERITED);
                $this->assertEmpty($value);
            }
        }
    }

    public static function provideOldAdminUrlsServeTheShell(): array
    {
        return [
            'page edit form' => ['url' => 'admin/pages/edit/EditForm/1'],
            'schema' => ['url' => 'admin/schema/foo'],
            'method schema' => ['url' => 'admin/methodSchema/Modals/EditorExternalLink'],
            'sudo mode' => ['url' => 'admin/sudomode/check'],
            'profile form' => ['url' => 'admin/myprofile/EditForm'],
            'assets api' => ['url' => 'admin/assets/api/readFolder'],
            'reports' => ['url' => 'admin/reports/show/foo'],
            'settings form' => ['url' => 'admin/settings/EditForm'],
            'archive form' => ['url' => 'admin/archive/EditForm'],
            'security grid field' => ['url' => 'admin/security/EditForm/field/Members'],
        ];
    }

    #[DataProvider('provideOldAdminUrlsServeTheShell')]
    public function testOldAdminUrlsServeTheShell(string $url): void
    {
        $this->logInWithPermission('ADMIN');
        $response = $this->get($url);
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringContainsString('<div id="shell-root">', $response->getBody());
    }
}
