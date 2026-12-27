<?php

namespace SilverStripe\Admin\Tests\Api;

use Composer\InstalledVersions;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ApiRootBuilder;
use SilverStripe\Admin\Api\MenuBuilder;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Admin\Tests\Api\ApiRootTest\RootAddKeyExtension;
use SilverStripe\Admin\Tests\Api\ApiRootTest\RootContextRecord;
use SilverStripe\Admin\Tests\Api\ApiRootTest\RootHiddenRecord;
use SilverStripe\Admin\Tests\Api\ApiRootTest\RootOpenRecord;
use SilverStripe\Admin\Tests\Api\ApiRootTest\RootRemoveKeyExtension;
use SilverStripe\Admin\Tests\Api\ApiRootTest\RootSiteNameExtension;
use SilverStripe\Admin\Tests\Api\ApiRootTest\RootSecuredRecord;
use SilverStripe\Admin\Tests\Api\ApiRootTest\RootVersionedRecord;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Environment;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Api\Records\RecordLister;
use LogicException;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;
use stdClass;

class ApiRootTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = [
        RootOpenRecord::class,
        RootHiddenRecord::class,
        RootContextRecord::class,
        RootSecuredRecord::class,
        RootVersionedRecord::class,
    ];

    private const OPEN = ['class' => RootOpenRecord::class, 'module' => 'root-test', 'name' => 'open-records'];

    private const HIDDEN = ['class' => RootHiddenRecord::class, 'module' => 'root-test', 'name' => 'hidden-records'];

    private const CONTEXT = [
        'class' => RootContextRecord::class,
        'module' => 'root-test',
        'name' => 'context-records',
        'context_only' => true,
    ];

    private const SECURED = [
        'class' => RootSecuredRecord::class,
        'module' => 'root-secured',
        'name' => 'secured-records',
        'permission' => 'CMS_ACCESS_CMSMain',
        'list_fields' => ['Code'],
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Config::modify()->set(OperationRegistry::class, 'operations', []);
        Config::modify()->set(MenuBuilder::class, 'served_model_admins', []);
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ApiRootTest::OPEN,
            ApiRootTest::HIDDEN,
            ApiRootTest::CONTEXT,
            ApiRootTest::SECURED,
        ]);
    }

    private function readRoot(string $role): array
    {
        $this->actAs($role);
        $response = $this->apiGet('admin/api', 'api-root');
        $this->assertStatus(200, $response);
        return json_decode((string) $response->getBody(), true);
    }

    private function sortedKeys(array $values): array
    {
        $keys = array_keys($values);
        sort($keys);
        return $keys;
    }

    public function testRootFixedKeys(): void
    {
        $body = $this->readRoot('administrator');
        $this->assertSame(['config', 'csrfToken', 'modules', 'version'], $this->sortedKeys($body));
        $this->assertIsString($body['csrfToken']);
        $this->assertNotSame('', $body['csrfToken']);
        $this->assertSame(InstalledVersions::getPrettyVersion('silverstripe/admin'), $body['version']);
        $config = $body['config'];
        $this->assertSame(
            ['absoluteBaseUrl', 'adminUrl', 'baseUrl', 'debugging', 'environment', 'logoutUrl', 'member', 'siteName'],
            $this->sortedKeys($config)
        );
        $this->assertIsBool($config['debugging']);
        $this->assertIsString($config['siteName']);
        unset($config['logoutUrl'], $config['member'], $config['siteName']);
        unset($config['debugging']);
        ksort($config);
        $this->assertSame([
            'absoluteBaseUrl' => Director::absoluteBaseURL(),
            'adminUrl' => AdminRootController::admin_url(),
            'baseUrl' => Director::baseURL(),
            'environment' => Director::get_environment_type(),
        ], $config);
    }

    public function testConfigNamesTheLoggedInMember(): void
    {
        $this->actAs('administrator');
        $member = Security::getCurrentUser();
        $member->FirstName = 'Jig';
        $member->Surname = 'Admin';
        $member->write();
        $this->assertSame(
            ['id' => (int) $member->ID, 'name' => 'Jig Admin'],
            $this->readRoot('administrator')['config']['member']
        );
    }

    public function testLogoutUrlIsTheBaseUrlWithSecurityLogoutAndTheSessionToken(): void
    {
        $body = $this->readRoot('administrator');
        $this->assertNotSame('', $body['csrfToken']);
        $this->assertSame(
            Director::baseURL() . 'Security/logout?SecurityID=' . $body['csrfToken'],
            $body['config']['logoutUrl']
        );
    }

    public function testLogoutUrlFollowsTheLogoutUrlConfigOfSecurity(): void
    {
        Config::modify()->set(Security::class, 'logout_url', 'custom/sign-out');
        $body = $this->readRoot('administrator');
        $this->assertSame(
            Director::baseURL() . 'custom/sign-out?SecurityID=' . $body['csrfToken'],
            $body['config']['logoutUrl']
        );
    }

    public function testMemberWithNoFirstNameOrSurnameHasAnEmptyName(): void
    {
        $body = $this->readRoot('editor');
        $this->assertSame('', $body['config']['member']['name']);
        $this->assertSame((int) Security::getCurrentUser()->ID, $body['config']['member']['id']);
    }

    public function testRecordedRootMasksTheTokenInsideLogoutUrl(): void
    {
        $originalRecord = Environment::getEnv('SS_CONTRACT_RECORD');
        $originalDir = Environment::getEnv('SS_CONTRACT_FIXTURE_DIR');
        $dir = sys_get_temp_dir() . '/api-root-mask-' . uniqid();
        $file = $dir . '/api-root.masked.json';
        try {
            Environment::setEnv('SS_CONTRACT_RECORD', '1');
            Environment::setEnv('SS_CONTRACT_FIXTURE_DIR', $dir);
            $this->actAs('administrator');
            $response = $this->apiRequest('GET', 'admin/api', 'api-root', fixture: 'masked');
            $token = json_decode((string) $response->getBody(), true)['csrfToken'];
            $this->assertFileExists($file);
            $text = file_get_contents($file);
            $recorded = json_decode($text, true);
            $this->assertSame(
                Director::baseURL() . 'Security/logout?SecurityID=<SecurityID>',
                $recorded['config']['logoutUrl']
            );
            $this->assertSame('<csrfToken>', $recorded['csrfToken']);
            $this->assertStringNotContainsString($token, $text);
        } finally {
            Environment::setEnv('SS_CONTRACT_RECORD', $originalRecord === false ? '' : $originalRecord);
            Environment::setEnv('SS_CONTRACT_FIXTURE_DIR', $originalDir === false ? '' : $originalDir);
            if (file_exists($file)) {
                unlink($file);
            }
            if (is_dir($dir)) {
                rmdir($dir);
            }
        }
    }

    public function testRootTokenPassesCsrfCheckOfWrite(): void
    {
        $token = $this->readRoot('administrator')['csrfToken'];
        $response = $this->apiRequest('POST', 'admin/api/nope/nope', 'error', [], ['X-SecurityID' => $token]);
        $this->assertStatus(404, $response);
        $this->assertSame('not_found', json_decode((string) $response->getBody(), true)['errors'][0]['code']);
    }

    public function testAdministratorModules(): void
    {
        $modules = $this->readRoot('administrator')['modules'];
        $this->assertSame(['root-secured', 'root-test'], $this->sortedKeys($modules));
        $this->assertSame(['hidden-records', 'open-records'], $this->sortedKeys($modules['root-test']['resources']));
        $this->assertSame(['secured-records'], array_keys($modules['root-secured']['resources']));
        $open = $modules['root-test']['resources']['open-records'];
        $hidden = $modules['root-test']['resources']['hidden-records'];
        $secured = $modules['root-secured']['resources']['secured-records'];
        foreach ([$open, $hidden, $secured] as $resource) {
            $can = $resource['can'];
            ksort($can);
            $this->assertSame(['create' => true, 'view' => true], $can);
            $this->assertSame(
                ['can', 'collectionOperations', 'columns', 'extensions', 'operations', 'versioned'],
                $this->sortedKeys($resource)
            );
            $this->assertFalse($resource['versioned']);
            $this->assertSame([], $resource['extensions']);
            $this->assertSame([], $resource['operations']);
            $this->assertSame([], $resource['collectionOperations']);
        }
        $this->assertSame([
            ['name' => 'Title', 'title' => 'Headline & teaser', 'sortable' => true],
            ['name' => 'Code', 'title' => 'Reference code', 'sortable' => true],
            ['name' => 'CodeLabel', 'title' => 'Code label', 'sortable' => false],
        ], $open['columns']);
        $this->assertSame([
            ['name' => 'Code', 'title' => 'Reference code', 'sortable' => true],
        ], $secured['columns']);
    }

    public function testEditorModules(): void
    {
        $modules = $this->readRoot('editor')['modules'];
        $this->assertSame(['root-secured', 'root-test'], $this->sortedKeys($modules));
        $this->assertSame(['open-records'], array_keys($modules['root-test']['resources']));
        $can = $modules['root-test']['resources']['open-records']['can'];
        ksort($can);
        $this->assertSame(['create' => false, 'view' => true], $can);
        $securedCan = $modules['root-secured']['resources']['secured-records']['can'];
        ksort($securedCan);
        $this->assertSame(['create' => true, 'view' => true], $securedCan);
    }

    public function testModuleWithNoViewableResourceIsLeftOut(): void
    {
        $modules = $this->readRoot('no-permissions')['modules'];
        $this->assertSame(['root-test'], array_keys($modules));
        $this->assertSame(['open-records'], array_keys($modules['root-test']['resources']));
        $can = $modules['root-test']['resources']['open-records']['can'];
        ksort($can);
        $this->assertSame(['create' => false, 'view' => true], $can);
    }

    public function testNoViewableResourceGivesEmptyModulesObject(): void
    {
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ApiRootTest::HIDDEN,
            ApiRootTest::SECURED,
        ]);
        $this->actAs('no-permissions');
        $response = $this->apiGet('admin/api', 'api-root');
        $this->assertStatus(200, $response);
        $modules = json_decode((string) $response->getBody())->modules;
        $this->assertInstanceOf(stdClass::class, $modules);
        $this->assertCount(0, get_object_vars($modules));
    }

    public static function provideIsSortable(): array
    {
        return [
            'database field' => [
                'name' => 'Email',
                'expected' => true,
            ],
            'password' => [
                'name' => 'Password',
                'expected' => false,
            ],
            'hidden field' => [
                'name' => 'Salt',
                'expected' => false,
            ],
            'getter' => [
                'name' => 'Title',
                'expected' => false,
            ],
            'unknown name' => [
                'name' => 'Nope',
                'expected' => false,
            ],
        ];
    }

    #[DataProvider('provideIsSortable')]
    public function testIsSortable(string $name, bool $expected): void
    {
        $this->assertSame($expected, RecordLister::singleton()->isSortable(Member::class, $name));
    }

    public function testResourceEntryListsTheExtensionsOfItsServedClassInConfigOrder(): void
    {
        $base = Director::baseURL() . '_resources/vendor/silverstripe/admin/tests/php/Api/ApiRootTest/';
        Config::modify()->set(ComponentRegistry::class, RootOpenRecord::class, [
            'extensions' => [
                'list-b' => 'silverstripe/admin:tests/php/Api/ApiRootTest/list-b.js',
                'list-a' => 'silverstripe/admin:tests/php/Api/ApiRootTest/list-a.js',
            ],
        ]);
        $modules = $this->readRoot('administrator')['modules'];
        $this->assertSame([$base . 'list-b.js', $base . 'list-a.js'], $modules['root-test']['resources']['open-records']['extensions']);
        $this->assertSame([], $modules['root-test']['resources']['hidden-records']['extensions']);
        $this->assertSame([], $modules['root-secured']['resources']['secured-records']['extensions']);
    }

    public function testSiteNameIsTheDefaultWhenNoExtensionRuns(): void
    {
        Config::modify()->set(ApiRootBuilder::class, 'extensions', []);
        $this->assertSame('Silverstripe', $this->readRoot('administrator')['config']['siteName']);
    }

    public function testDefaultSiteNameConfigSetsTheDefault(): void
    {
        Config::modify()->set(ApiRootBuilder::class, 'extensions', []);
        Config::modify()->set(ApiRootBuilder::class, 'default_site_name', 'Jig default');
        $this->assertSame('Jig default', $this->readRoot('administrator')['config']['siteName']);
    }

    public function testUpdateApiRootConfigHookChangesTheConfigAndReceivesTheMember(): void
    {
        Config::modify()->set(ApiRootBuilder::class, 'extensions', [RootSiteNameExtension::class]);
        Config::modify()->set(ApiRootBuilder::class, 'default_site_name', 'Jig default');
        $body = $this->readRoot('administrator');
        $this->assertSame('Jig default for ' . Security::getCurrentUser()->ID, $body['config']['siteName']);
    }

    public function testUpdateApiRootConfigHookThatAddsAKeyThrowsNamingEachKey(): void
    {
        Config::modify()->set(ApiRootBuilder::class, 'extensions', [RootAddKeyExtension::class]);
        $member = $this->createMemberWithPermission('ADMIN');
        try {
            ApiRootBuilder::create()->build($member);
            $this->fail('The build did not stop on the added keys.');
        } catch (LogicException $e) {
            $this->assertStringContainsString('jigExtra', $e->getMessage());
            $this->assertStringContainsString('jigOther', $e->getMessage());
        }
    }

    public function testUpdateApiRootConfigHookThatRemovesAKeyThrowsNamingTheKey(): void
    {
        Config::modify()->set(ApiRootBuilder::class, 'extensions', [RootRemoveKeyExtension::class]);
        $member = $this->createMemberWithPermission('ADMIN');
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('logoutUrl');
        ApiRootBuilder::create()->build($member);
    }

    public function testVersionedFollowsTheVersionedExtensionOfTheClass(): void
    {
        Config::modify()->set(ResourceRegistry::class, 'served_classes', [
            ApiRootTest::OPEN,
            ApiRootTest::HIDDEN,
            ApiRootTest::CONTEXT,
            ApiRootTest::SECURED,
            ['class' => RootVersionedRecord::class, 'module' => 'root-versioned', 'name' => 'versioned-records'],
        ]);
        $modules = $this->readRoot('administrator')['modules'];
        $this->assertTrue($modules['root-versioned']['resources']['versioned-records']['versioned']);
        $this->assertFalse($modules['root-test']['resources']['open-records']['versioned']);
    }
}
