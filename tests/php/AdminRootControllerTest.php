<?php

namespace SilverStripe\Admin\Tests;

use RuntimeException;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Kernel;
use SilverStripe\Dev\FunctionalTest;
use Throwable;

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

    public function testLegacyRoutingReachesSectionController(): void
    {
        $this->logInWithPermission('ADMIN');
        $response = AdminRootController::withLegacyRouting(fn () => $this->get('admin/sudomode/check'));
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringNotContainsString('ss-boot', $response->getBody());
        $data = json_decode($response->getBody(), true);
        $this->assertIsArray($data);
        $this->assertArrayHasKey('active', $data);
        $this->assertIsBool($data['active']);
    }

    public function testLegacyRoutingRedirectsBareAdmin(): void
    {
        $this->logInWithPermission('ADMIN');
        $response = AdminRootController::withLegacyRouting(fn () => $this->get('admin'));
        $this->assertSame(302, $response->getStatusCode());
        $this->assertStringEndsWith('admin/pages', $response->getHeader('Location'));
    }

    public function testLegacyRoutingReturnsValueAndTurnsOff(): void
    {
        $this->logInWithPermission('ADMIN');
        $value = AdminRootController::withLegacyRouting(fn () => 'jig-value');
        $this->assertSame('jig-value', $value);
        $response = $this->get('admin/sudomode/check');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertStringContainsString(self::SHELL_MARKER, $response->getBody());
    }

    public function testLegacyRoutingTurnsOffAfterException(): void
    {
        $this->logInWithPermission('ADMIN');
        $caught = null;
        try {
            AdminRootController::withLegacyRouting(function () {
                throw new RuntimeException('jig-boom');
            });
        } catch (RuntimeException $exception) {
            $caught = $exception;
        }
        $this->assertNotNull($caught);
        $this->assertSame('jig-boom', $caught->getMessage());
        $response = $this->get('admin/sudomode/check');
        $this->assertStringContainsString(self::SHELL_MARKER, $response->getBody());
    }

    public function testLegacyRoutingNeverReachesOldHandlersOutsideDev(): void
    {
        $this->logInWithPermission('ADMIN');
        $kernel = Injector::inst()->get(Kernel::class);
        $response = null;
        try {
            $kernel->setEnvironment('live');
            try {
                AdminRootController::withLegacyRouting(function () use (&$response) {
                    $response = $this->get('admin/sudomode/check');
                });
            } catch (Throwable) {
            }
        } finally {
            $kernel->setEnvironment('dev');
        }
        $this->assertTrue($response === null || str_contains($response->getBody(), self::SHELL_MARKER));
    }
}
