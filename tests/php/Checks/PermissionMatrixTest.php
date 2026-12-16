<?php

namespace SilverStripe\Admin\Tests\Checks;

use Exception;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Control\Director;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\PermissionRole;
use SilverStripe\Versioned\Versioned;
use SilverStripe\Versioned\ChangeSet;
use SilverStripe\Versioned\ChangeSetItem;

class PermissionMatrixTest extends ApiTestCase
{
    use PermissionMatrix;

    private const ROLES = ['administrator', 'editor', 'viewer', 'no-permissions', 'anonymous'];

    private const SAMPLES_FILE = __DIR__ . '/../../../../../../jig/route-samples.json';

    private const EXPECTED_API_LINES = [
        'GET /admin/api administrator 200',
        'GET /admin/api/admin/menu administrator 200',
        'GET /admin/api/framework/sudo-mode administrator 200',
        'GET /admin/api/framework/members/{id} administrator 200',
        'GET /admin/api/framework/members/{id}/schema administrator 200',
        'PATCH /admin/api/framework/members/{id} administrator 200',
        'POST /admin/api/framework/members administrator 201',
        'DELETE /admin/api/framework/members/{id} administrator 204',
        'POST /admin/api/framework/members:password-strength administrator 200',
        'GET /admin/api/framework/groups/{id} administrator 200',
        'PATCH /admin/api/framework/groups/{id} administrator 200',
        'POST /admin/api/framework/groups administrator 201',
        'DELETE /admin/api/framework/groups/{id} administrator 204',
        'GET /admin/api/framework/permission-roles/{id} administrator 200',
        'PATCH /admin/api/framework/permission-roles/{id} administrator 200',
        'POST /admin/api/framework/permission-roles administrator 201',
        'DELETE /admin/api/framework/permission-roles/{id} administrator 204',
        'GET /admin/api/siteconfig/site-config administrator 200',
        'PATCH /admin/api/siteconfig/site-config administrator 200',
        'GET /admin/api/siteconfig/site-config editor 200',
        'PATCH /admin/api/siteconfig/site-config editor 200',
        'GET /admin/api/siteconfig/site-config viewer 403',
        'PATCH /admin/api/siteconfig/site-config viewer 403',
        'GET /admin/api/siteconfig/site-config/schema viewer 403',
        'GET /admin/api/siteconfig/site-config no-permissions 403',
        'PATCH /admin/api/siteconfig/site-config no-permissions 403',
    ];

    private const EXPECTED = [
        'GET /jig-check/records administrator 200 rows=2',
        'GET /jig-check/records anonymous 401 rows=0',
        'GET /jig-check/records editor 200 rows=2',
        'GET /jig-check/records no-permissions 200 rows=0',
        'GET /jig-check/records viewer 200 rows=2',
        'GET /jig-check/records/{id} administrator 200',
        'GET /jig-check/records/{id} anonymous 401',
        'GET /jig-check/records/{id} editor 200',
        'GET /jig-check/records/{id} no-permissions 403',
        'GET /jig-check/records/{id} viewer 200',
        'PATCH /jig-check/records/{id} administrator 200',
        'PATCH /jig-check/records/{id} anonymous 401',
        'PATCH /jig-check/records/{id} editor 200',
        'PATCH /jig-check/records/{id} no-permissions 403',
        'PATCH /jig-check/records/{id} viewer 403',
        'POST /jig-check/records/{id}/publish administrator 200',
        'POST /jig-check/records/{id}/publish anonymous 401',
        'POST /jig-check/records/{id}/publish editor 403',
        'POST /jig-check/records/{id}/publish no-permissions 403',
        'POST /jig-check/records/{id}/publish viewer 403',
    ];

    protected static $fixture_file = 'JigCheckControllerTest.yml';

    protected static $extra_dataobjects = [JigCheckRecord::class];

    protected function setUp(): void
    {
        parent::setUp();
        Director::config()->set('rules', [
            'jig-check' => JigCheckController::class,
        ] + Director::config()->get('rules'));
    }

    private function firstID(): int
    {
        return $this->idFromFixture(JigCheckRecord::class, 'first');
    }

    private function jigCheckRoutes(): array
    {
        return array_values(array_filter(
            RouteSources::all(),
            fn (array $route) => str_starts_with($route['template'], '/jig-check/')
        ));
    }

    private function jigCheckLines(array $lines): array
    {
        return array_values(array_filter($lines, fn (string $line) => str_contains($line, ' /jig-check/')));
    }

    private function excludeTestOnlySubclasses(): void
    {
        $entries = Config::inst()->get(ResourceRegistry::class, 'served_classes');
        foreach ($entries as $index => $entry) {
            $entries[$index]['exclude'] = array_values(array_filter(
                ClassInfo::subclassesFor($entry['class'], false),
                fn (string $class) => is_a($class, TestOnly::class, true)
            ));
        }
        Config::modify()->set(ResourceRegistry::class, 'served_classes', $entries);
    }

    private function createSampleRecords(array $samples): void
    {
        $records = [
            '{id}@framework/members' => Member::create([
                'Email' => 'matrix-sample@example.com',
                'FirstName' => 'Matrix',
            ]),
            '{id}@framework/groups' => Group::create(['Title' => 'Matrix sample']),
            '{id}@framework/permission-roles' => PermissionRole::create(['Title' => 'Matrix sample']),
        ];
        foreach ($records as $key => $record) {
            $record->ID = (int) $samples[$key];
            $record->write(false, true);
        }
    }

    private function recordCounts(): array
    {
        return [
            Member::get()->count(),
            Group::get()->count(),
            PermissionRole::get()->count(),
            ChangeSet::get()->count(),
            ChangeSetItem::get()->count(),
        ];
    }

    public function testMatrixOverEveryRouteAsEveryRoleHoldsTheExpectedCells(): void
    {
        $this->expectProbeLog('warning', '/"Permissions" is a SilverStripe\\\\Security\\\\PermissionCheckboxSetField_Readonly/');
        $this->expectProbeLog('warning', '/"LoginSessions" is a SilverStripe\\\\SessionManager\\\\FormFields\\\\SessionManagerField/');
        $this->excludeTestOnlySubclasses();
        $fileSamples = json_decode(file_get_contents(self::SAMPLES_FILE), true, flags: JSON_THROW_ON_ERROR);
        $this->createSampleRecords($fileSamples);
        $samples = array_merge(['{id}' => $this->firstID()], array_filter($fileSamples, fn ($key) => $key !== '{id}', ARRAY_FILTER_USE_KEY));
        foreach (self::ROLES as $role) {
            $this->actAs($role);
        }
        $countsBefore = $this->recordCounts();
        $routes = RouteSources::all();
        $lines = $this->permissionMatrix($routes, self::ROLES, $samples);
        $this->writePermissionMatrix($lines);
        $this->assertCount(count($routes) * 5, $lines);
        $sorted = $lines;
        sort($sorted);
        $this->assertSame($sorted, $lines);
        $this->assertSame(self::EXPECTED, $this->jigCheckLines($lines));
        $listKeys = [];
        foreach ($routes as $route) {
            if ($route['list'] ?? false) {
                $listKeys[$route['method'] . ' ' . $route['template']] = true;
            }
        }
        foreach ($lines as $line) {
            $this->assertMatchesRegularExpression(
                '/^[A-Z]+ \S+ (administrator|editor|viewer|no-permissions|anonymous) \d{3}( rows=\d+)?$/',
                $line
            );
            preg_match('/^([A-Z]+ \S+) (\S+) (\d{3})/', $line, $parts);
            $this->assertSame(isset($listKeys[$parts[1]]), str_contains($line, ' rows='));
            $this->assertDoesNotMatchRegularExpression('/ 5\d\d( |$)/', $line);
            if (str_starts_with(explode(' ', $line)[1], '/admin/api') && $parts[2] === 'anonymous') {
                $this->assertSame('401', $parts[3]);
                if (isset($listKeys[$parts[1]])) {
                    $this->assertStringEndsWith(' rows=0', $line);
                }
            }
        }
        $expected = array_merge(self::EXPECTED_API_LINES, [
            'GET /admin/api/framework/members administrator 200 rows=' . Member::get()->count(),
            'GET /admin/api/framework/groups administrator 200 rows=' . Group::get()->count(),
            'GET /admin/api/framework/permission-roles administrator 200 rows=' . PermissionRole::get()->count(),
        ]);
        foreach ($expected as $line) {
            $this->assertContains($line, $lines);
        }
        $this->assertSame($countsBefore, $this->recordCounts());
        $member = Member::get()->byID(4);
        $this->assertSame('matrix-sample@example.com', $member->Email);
        $this->assertSame('Matrix', $member->FirstName);
    }

    public function testCellsDoNotDependOnTheirOrderAndWriteCellsLeaveNothingBehind(): void
    {
        $id = $this->firstID();
        $reversed = $this->permissionMatrix(array_reverse($this->jigCheckRoutes()), array_reverse(self::ROLES), ['{id}' => $id]);
        $forward = $this->permissionMatrix($this->jigCheckRoutes(), self::ROLES, ['{id}' => $id]);
        $this->assertSame($forward, $reversed);
        $this->assertSame(self::EXPECTED, $this->jigCheckLines($forward));
        $draft = Versioned::get_by_stage(JigCheckRecord::class, Versioned::DRAFT)->byID($id);
        $this->assertSame('First record', $draft->Title);
        $this->assertSame('First content', $draft->Content);
        $this->assertSame('code-one', $draft->Code);
        $this->assertNull(Versioned::get_by_stage(JigCheckRecord::class, Versioned::LIVE)->byID($id));
        $this->assertSame(2, Versioned::get_by_stage(JigCheckRecord::class, Versioned::DRAFT)->count());
    }

    public function testWritePermissionMatrixWritesToTheEnvironmentPathOnlyWhenItIsSet(): void
    {
        $original = getenv('SS_JIG_MATRIX_OUT');
        $path = tempnam(sys_get_temp_dir(), 'matrix-');
        unlink($path);
        $lines = ['GET /x administrator 200', 'GET /x anonymous 401'];
        try {
            putenv("SS_JIG_MATRIX_OUT=$path");
            $this->writePermissionMatrix($lines);
            $this->assertSame("GET /x administrator 200\nGET /x anonymous 401\n", file_get_contents($path));
            unlink($path);
            putenv('SS_JIG_MATRIX_OUT');
            $this->writePermissionMatrix($lines);
            $this->assertFileDoesNotExist($path);
            putenv('SS_JIG_MATRIX_OUT=');
            $this->writePermissionMatrix($lines);
            $this->assertFileDoesNotExist($path);
        } finally {
            putenv($original === false ? 'SS_JIG_MATRIX_OUT' : 'SS_JIG_MATRIX_OUT=' . $original);
            if (file_exists($path)) {
                unlink($path);
            }
        }
    }

    public function testAWriteCellDoesNotTripTheTableCheckWhenThePublishRouteWritesLive(): void
    {
        $id = $this->firstID();
        $publish = array_values(array_filter(
            RouteSources::all(),
            fn (array $route) => $route['method'] === 'POST' && $route['template'] === '/jig-check/records/{id}/publish'
        ));
        $this->assertCount(1, $publish);
        $lines = $this->permissionMatrix($publish, ['administrator'], ['{id}' => $id]);
        $this->assertSame(['POST /jig-check/records/{id}/publish administrator 200'], $lines);
        $this->assertNull(Versioned::get_by_stage(JigCheckRecord::class, Versioned::LIVE)->byID($id));
    }

    public function testFillTemplateFillsEveryPlaceholder(): void
    {
        $this->assertSame('/jig-check/records/7/publish', $this->fillTemplate('/jig-check/records/{id}/publish', ['{id}' => 7]));
        $this->assertSame('/a/3/b/x', $this->fillTemplate('/a/{id}/b/{child}', ['{id}' => '3', '{child}' => 'x']));
        $this->assertSame('/a/3/3', $this->fillTemplate('/a/{id}/{id}', ['{id}' => '3']));
        $this->assertSame('/jig-check/records', $this->fillTemplate('/jig-check/records', []));
        $this->assertSame('/jig-check/records', $this->fillTemplate('/jig-check/records', ['{id}' => '3']));
    }

    public static function provideFillTemplateReadsThePerResourceKeyFirst(): array
    {
        $samples = ['{id}' => '1', '{id}@framework/members' => '3'];
        return [
            'record of the resource' => [
                'template' => '/admin/api/framework/members/{id}',
                'samples' => $samples,
                'expected' => '/admin/api/framework/members/3',
            ],
            'action of the resource' => [
                'template' => '/admin/api/framework/members/{id}:unlock',
                'samples' => $samples,
                'expected' => '/admin/api/framework/members/3:unlock',
            ],
            'schema of the resource' => [
                'template' => '/admin/api/framework/members/{id}/schema',
                'samples' => $samples,
                'expected' => '/admin/api/framework/members/3/schema',
            ],
            'another resource keeps the plain key' => [
                'template' => '/admin/api/framework/groups/{id}',
                'samples' => $samples,
                'expected' => '/admin/api/framework/groups/1',
            ],
            'collection without a placeholder' => [
                'template' => '/admin/api/framework/members',
                'samples' => $samples,
                'expected' => '/admin/api/framework/members',
            ],
            'collection action without a placeholder' => [
                'template' => '/admin/api/framework/members:password-strength',
                'samples' => $samples,
                'expected' => '/admin/api/framework/members:password-strength',
            ],
            'template outside the API' => [
                'template' => '/jig-check/records/{id}',
                'samples' => $samples,
                'expected' => '/jig-check/records/1',
            ],
            'per-resource key listed last' => [
                'template' => '/admin/api/framework/members/{id}',
                'samples' => ['{id}' => '1', '{id}@framework/members' => '3'],
                'expected' => '/admin/api/framework/members/3',
            ],
            'per-resource key listed first' => [
                'template' => '/admin/api/framework/members/{id}',
                'samples' => ['{id}@framework/members' => '3', '{id}' => '1'],
                'expected' => '/admin/api/framework/members/3',
            ],
            'key of a resource with a similar name' => [
                'template' => '/admin/api/framework/members/{id}',
                'samples' => ['{id}' => '1', '{id}@framework/member' => '9'],
                'expected' => '/admin/api/framework/members/1',
            ],
            'resource whose name starts with a keyed resource' => [
                'template' => '/admin/api/framework/members-extra/{id}',
                'samples' => $samples,
                'expected' => '/admin/api/framework/members-extra/1',
            ],
        ];
    }

    #[DataProvider('provideFillTemplateReadsThePerResourceKeyFirst')]
    public function testFillTemplateReadsThePerResourceKeyFirst(string $template, array $samples, string $expected): void
    {
        $this->assertSame($expected, $this->fillTemplate($template, $samples));
    }

    public static function provideFillTemplateThrowsWhenAPlaceholderIsLeft(): array
    {
        return [
            'unknown curly placeholder' => [
                'template' => '/jig-check/records/{slug}',
                'samples' => ['{id}' => '1'],
            ],
            'angle placeholder' => [
                'template' => '/jig-check/records/<id>',
                'samples' => ['{id}' => '1'],
            ],
            'one placeholder left of two' => [
                'template' => '/a/{id}/{child}',
                'samples' => ['{id}' => '1'],
            ],
            'only another resource has a sample' => [
                'template' => '/admin/api/framework/members/{id}',
                'samples' => ['{id}@framework/groups' => '4'],
            ],
            'a sample for a resource outside the API' => [
                'template' => '/jig-check/records/{id}',
                'samples' => ['{id}@framework/members' => '3'],
            ],
        ];
    }

    #[DataProvider('provideFillTemplateThrowsWhenAPlaceholderIsLeft')]
    public function testFillTemplateThrowsWhenAPlaceholderIsLeft(string $template, array $samples): void
    {
        $this->expectException(Exception::class);
        $this->expectExceptionMessage($template);
        $this->fillTemplate($template, $samples);
    }

    public function testARoutesOwnSamplesOverrideTheSharedSamplesKeyByKey(): void
    {
        $route = [
            'method' => 'GET',
            'template' => '/jig-check/records/{id}',
            'writesLive' => false,
            'schema' => 'test:jig-check-record',
            'body' => null,
        ];
        $shared = ['{id}' => $this->firstID()];
        $overridden = $this->permissionMatrix([$route + ['samples' => ['{id}' => '999999']]], ['administrator'], $shared);
        $this->assertSame(['GET /jig-check/records/{id} administrator 404'], $overridden);
        $kept = $this->permissionMatrix([$route + ['samples' => ['{other}' => 'x']]], ['administrator'], $shared);
        $this->assertSame(['GET /jig-check/records/{id} administrator 200'], $kept);
    }

    public function testTheMatrixThrowsOnARouteWhoseTemplateItCannotFill(): void
    {
        $route = [
            'method' => 'GET',
            'template' => '/jig-check/records/{slug}',
            'writesLive' => false,
            'schema' => 'test:jig-check-record',
            'body' => null,
        ];
        $this->expectException(Exception::class);
        $this->expectExceptionMessage('/jig-check/records/{slug}');
        $this->permissionMatrix([$route], ['administrator'], ['{id}' => $this->firstID()]);
    }
}
