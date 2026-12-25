<?php

namespace SilverStripe\Admin\Tests;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Dev\FunctionalTest;

class AdminShellRefusalTest extends FunctionalTest
{
    protected $usesDatabase = true;

    protected $autoFollowRedirection = false;

    private const REFUSAL = "I'm sorry, but you can't access that part of the CMS.";

    private const BOOT_LINE = "import { bootShell } from '@silverstripe/admin'; bootShell();";

    public static function provideSecuritySectionUrlsAreRefused(): array
    {
        return [
            'members screen' => ['url' => 'admin/security/members'],
            'bare section segment' => ['url' => 'admin/security'],
            'deeper url below the segment' => ['url' => 'admin/security/groups/new'],
        ];
    }

    #[DataProvider('provideSecuritySectionUrlsAreRefused')]
    public function testSecuritySectionUrlsAreRefused(string $url): void
    {
        $this->logInWithPermission('CMS_ACCESS_CMSMain');
        $response = $this->get($url);
        $this->assertSame(403, $response->getStatusCode());
        $this->assertStringContainsString(self::REFUSAL, html_entity_decode($response->getBody(), ENT_QUOTES | ENT_HTML5));
        $this->assertStringNotContainsString('<script type="importmap">', $response->getBody());
    }

    public function testAdministratorGetsTheShellOnTheSecuritySection(): void
    {
        $this->logInWithPermission('ADMIN');
        $response = $this->get('admin/security/members');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertShell($response->getBody());
        $this->assertStringNotContainsString(self::REFUSAL, html_entity_decode($response->getBody(), ENT_QUOTES | ENT_HTML5));
    }

    public function testMemberWithOnlyTheSectionCodeGetsTheShellOnThatSection(): void
    {
        $this->logInWithPermission('CMS_ACCESS_SecurityAdmin');
        $response = $this->get('admin/security/members');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertShell($response->getBody());
        $this->assertStringNotContainsString(self::REFUSAL, html_entity_decode($response->getBody(), ENT_QUOTES | ENT_HTML5));
    }

    public function testPathThatNamesNoSectionGetsTheShell(): void
    {
        $this->logInWithPermission('CMS_ACCESS_CMSMain');
        $response = $this->get('admin/no-such-section');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertShell($response->getBody());
        $this->assertStringNotContainsString(self::REFUSAL, html_entity_decode($response->getBody(), ENT_QUOTES | ENT_HTML5));
    }

    public function testMemberWithOnlySecurityAccessIsRefusedOnThePagesSection(): void
    {
        $this->logInWithPermission('CMS_ACCESS_SecurityAdmin');
        $response = $this->get('admin/pages');
        $this->assertSame(403, $response->getStatusCode());
        $this->assertStringContainsString(self::REFUSAL, html_entity_decode($response->getBody(), ENT_QUOTES | ENT_HTML5));
        $this->assertStringNotContainsString('<script type="importmap">', $response->getBody());
    }

    public function testProfileStaysOpenToEveryCmsUser(): void
    {
        $this->logInWithPermission('CMS_ACCESS_CMSMain');
        $response = $this->get('admin/myprofile');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertShell($response->getBody());
    }

    public function testLoggedOutRequestForASectionGoesToTheLoginPage(): void
    {
        $this->logOut();
        $response = $this->get('admin/security/members');
        $this->assertSame(302, $response->getStatusCode());
        $this->assertStringContainsString(
            'Security/login?BackURL=%2Fadmin%2Fsecurity%2Fmembers',
            $response->getHeader('Location')
        );
    }

    private function assertShell(string $body): void
    {
        $this->assertSame(1, substr_count($body, '<script type="importmap">'));
        $this->assertStringContainsString('<script type="module">' . self::BOOT_LINE . '</script>', $body);
    }
}
