<?php

namespace SilverStripe\Admin\Tests\Checks;

use Exception;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Assets\File;
use SilverStripe\Assets\Folder;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\PermissionRole;
use SilverStripe\Versioned\Versioned;
use SilverStripe\Versioned\ChangeSet;
use SilverStripe\Versioned\ChangeSetItem;

class PermissionMatrixTest extends ApiTestCase
{
    use PermissionMatrix;

    protected $usesDatabase = true;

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
        'POST /admin/api/framework/members:unlock administrator 200',
        'PATCH /admin/api/framework/members administrator 200',
        'PATCH /admin/api/framework/groups administrator 200',
        'PATCH /admin/api/framework/permission-roles administrator 200',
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

    /**
     * The cells of the group routes, which take the permission model of the real entry; the list of an administrator
     * counts the groups of the test run, so the test checks it by its count
     */
    private const EXPECTED_GROUP_LINES = [
        'DELETE /admin/api/framework/groups/{id} administrator 204',
        'DELETE /admin/api/framework/groups/{id} anonymous 401',
        'DELETE /admin/api/framework/groups/{id} editor 404',
        'DELETE /admin/api/framework/groups/{id} no-permissions 404',
        'DELETE /admin/api/framework/groups/{id} viewer 404',
        'GET /admin/api/framework/groups anonymous 401 rows=0',
        'GET /admin/api/framework/groups editor 403 rows=0',
        'GET /admin/api/framework/groups no-permissions 403 rows=0',
        'GET /admin/api/framework/groups viewer 403 rows=0',
        'GET /admin/api/framework/groups/{id} administrator 200',
        'GET /admin/api/framework/groups/{id} anonymous 401',
        'GET /admin/api/framework/groups/{id} editor 404',
        'GET /admin/api/framework/groups/{id} no-permissions 404',
        'GET /admin/api/framework/groups/{id} viewer 404',
        'PATCH /admin/api/framework/groups administrator 200',
        'PATCH /admin/api/framework/groups anonymous 401',
        'PATCH /admin/api/framework/groups editor 403',
        'PATCH /admin/api/framework/groups no-permissions 403',
        'PATCH /admin/api/framework/groups viewer 403',
        'PATCH /admin/api/framework/groups/{id} administrator 200',
        'PATCH /admin/api/framework/groups/{id} anonymous 401',
        'PATCH /admin/api/framework/groups/{id} editor 404',
        'PATCH /admin/api/framework/groups/{id} no-permissions 404',
        'PATCH /admin/api/framework/groups/{id} viewer 404',
        'POST /admin/api/framework/groups administrator 201',
        'POST /admin/api/framework/groups anonymous 401',
        'POST /admin/api/framework/groups editor 403',
        'POST /admin/api/framework/groups no-permissions 403',
        'POST /admin/api/framework/groups viewer 403',
    ];

    private const GROUP_TEMPLATES = ['/admin/api/framework/groups', '/admin/api/framework/groups/{id}'];

    private function groupRoutes(): array
    {
        return array_values(array_filter(
            RouteSources::all(),
            fn (array $route) => in_array($route['template'], PermissionMatrixTest::GROUP_TEMPLATES, true)
        ));
    }

    private function groupLines(array $lines): array
    {
        return array_values(array_filter(
            $lines,
            fn (string $line) => in_array(explode(' ', $line)[1], PermissionMatrixTest::GROUP_TEMPLATES, true)
                && !str_starts_with($line, 'GET /admin/api/framework/groups administrator')
        ));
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
            '{id}@cms/pages' => SiteTree::create(['Title' => 'Matrix sample']),
            '{id}@assets/files' => Folder::create(['Name' => 'matrix-sample']),
        ];
        foreach ($records as $key => $record) {
            $record->ID = (int) $samples[$key];
            $record->write(false, true);
            if ($record instanceof Folder) {
                // A folder has no publish step, so a real one is on the live stage too
                $record->publishSingle();
            }
        }
    }

    private function createChildSampleRecords(array $routes, array $samples): void
    {
        $classes = [
            'roles' => PermissionRole::class,
            'viewer-groups' => Group::class,
            'editor-groups' => Group::class,
            'viewer-members' => Member::class,
            'editor-members' => Member::class,
        ];
        foreach ($routes as $route) {
            if (!preg_match('#/(roles|viewer-groups|editor-groups|viewer-members|editor-members)/\{child\}#', $route['template'], $matches)) {
                continue;
            }
            $id = (int) array_merge($samples, $route['samples'] ?? [])['{child}'];
            $class = $classes[$matches[1]];
            if (!$class::get()->byID($id)) {
                $record = $class::create();
                $record->ID = $id;
                $record->write(false, true);
            }
        }
    }

    private function recordCounts(): array
    {
        return [
            Member::get()->count(),
            Group::get()->count(),
            PermissionRole::get()->count(),
            SiteTree::get()->count(),
            File::get()->count(),
            ChangeSet::get()->count(),
            ChangeSetItem::get()->count(),
        ];
    }

    public function testMatrixOverEveryRouteAsEveryRoleHoldsTheExpectedCells(): void
    {
        $this->excludeTestOnlySubclasses();
        $fileSamples = json_decode(file_get_contents(PermissionMatrixTest::SAMPLES_FILE), true, flags: JSON_THROW_ON_ERROR);
        $this->createSampleRecords($fileSamples);
        $samples = $fileSamples;
        foreach (PermissionMatrixTest::ROLES as $role) {
            $this->actAs($role);
        }
        $routes = RouteSources::all();
        $this->createChildSampleRecords($routes, $samples);
        $countsBefore = $this->recordCounts();
        $lines = $this->permissionMatrix($routes, PermissionMatrixTest::ROLES, $samples);
        $this->writePermissionMatrix($lines);
        $this->assertCount(count($routes) * 5, $lines);
        $sorted = $lines;
        sort($sorted);
        $this->assertSame($sorted, $lines);
        $this->assertSame(PermissionMatrixTest::EXPECTED_GROUP_LINES, $this->groupLines($lines));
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
        $expected = array_merge(PermissionMatrixTest::EXPECTED_API_LINES, [
            'GET /admin/api/framework/members administrator 200 rows=' . Member::get()->count(),
            'GET /admin/api/framework/groups administrator 200 rows=' . Group::get()->count(),
            'GET /admin/api/framework/permission-roles administrator 200 rows=' . PermissionRole::get()->count(),
            'GET /admin/api/cms/pages administrator 200 rows=' . SiteTree::get()->count(),
            'GET /admin/api/assets/files administrator 200 rows=' . File::get()->count(),
        ]);
        foreach ($expected as $line) {
            $this->assertContains($line, $lines);
        }
        $groups = '/admin/api/framework/groups/{id}';
        $pages = '/admin/api/cms/pages/{id}';
        $files = '/admin/api/assets/files/{id}';
        $segments = ['viewer-groups', 'editor-groups', 'viewer-members', 'editor-members'];
        $variantRoutes = [[$pages, '?variant=settings'], [$files, '?variant=file-editor']];
        $prefixes = ["GET $groups/roles administrator 200 rows="];
        $exact = [
            "GET $groups/roles/types administrator 200",
            "PUT $groups/roles/{child} administrator 204",
        ];
        foreach ($variantRoutes as [$base, $suffix]) {
            foreach ($segments as $segment) {
                $prefixes[] = "GET $base/$segment$suffix administrator 200 rows=";
                $exact[] = "GET $base/$segment/types$suffix administrator 200";
                $exact[] = "PUT $base/$segment/{child}$suffix administrator 204";
            }
            array_push(
                $exact,
                "GET $base$suffix administrator 200",
                "GET $base/schema$suffix administrator 200",
                "PATCH $base$suffix administrator 200"
            );
        }
        foreach ($prefixes as $prefix) {
            $this->assertCount(1, array_filter($lines, fn (string $line) => str_starts_with($line, $prefix)));
        }
        foreach ($exact as $line) {
            $this->assertContains($line, $lines);
        }
        $this->assertSame($countsBefore, $this->recordCounts());
        $member = Member::get()->byID(4);
        $this->assertSame('matrix-sample@example.com', $member->Email);
        $this->assertSame('Matrix', $member->FirstName);
    }

    public function testCellsDoNotDependOnTheirOrderAndWriteCellsLeaveNothingBehind(): void
    {
        $this->excludeTestOnlySubclasses();
        $samples = json_decode(file_get_contents(PermissionMatrixTest::SAMPLES_FILE), true, flags: JSON_THROW_ON_ERROR);
        $this->createSampleRecords($samples);
        $reversed = $this->permissionMatrix(array_reverse($this->groupRoutes()), array_reverse(PermissionMatrixTest::ROLES), $samples);
        $forward = $this->permissionMatrix($this->groupRoutes(), PermissionMatrixTest::ROLES, $samples);
        $this->assertSame($forward, $reversed);
        $this->assertSame(PermissionMatrixTest::EXPECTED_GROUP_LINES, $this->groupLines($forward));
        $group = Group::get()->byID((int) $samples['{id}@framework/groups']);
        $this->assertSame('Matrix sample', $group->Title);
        $this->assertSame(1, Group::get()->filter('Title', 'Matrix sample')->count());
        $this->assertNull(Group::get()->filter('Title', 'Conformance')->first());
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

    public function testAWriteCellDoesNotTripTheTableCheckWhenTheRouteWritesLive(): void
    {
        $this->excludeTestOnlySubclasses();
        $samples = json_decode(file_get_contents(PermissionMatrixTest::SAMPLES_FILE), true, flags: JSON_THROW_ON_ERROR);
        $this->createSampleRecords($samples);
        $id = (int) $samples['{id}@assets/files'];
        $write = array_values(array_filter(
            RouteSources::all(),
            fn (array $route) => $route['method'] === 'PATCH' && $route['template'] === '/admin/api/assets/files/{id}'
        ));
        $this->assertCount(1, $write);
        $this->assertTrue($write[0]['writesLive']);
        $lines = $this->permissionMatrix($write, ['administrator'], $samples);
        $this->assertSame(['PATCH /admin/api/assets/files/{id} administrator 200'], $lines);
        $this->assertNotSame('Conformance', Versioned::get_by_stage(File::class, Versioned::LIVE)->byID($id)->Title);
    }

    public function testFillTemplateFillsEveryPlaceholder(): void
    {
        $this->assertSame('/admin/api/framework/groups/7/members', $this->fillTemplate('/admin/api/framework/groups/{id}/members', ['{id}' => 7]));
        $this->assertSame('/a/3/b/x', $this->fillTemplate('/a/{id}/b/{child}', ['{id}' => '3', '{child}' => 'x']));
        $this->assertSame('/a/3/3', $this->fillTemplate('/a/{id}/{id}', ['{id}' => '3']));
        $this->assertSame('/admin/api/framework/groups', $this->fillTemplate('/admin/api/framework/groups', []));
        $this->assertSame('/admin/api/framework/groups', $this->fillTemplate('/admin/api/framework/groups', ['{id}' => '3']));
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
                'template' => '/records/{id}',
                'samples' => $samples,
                'expected' => '/records/1',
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
                'template' => '/admin/api/framework/groups/{slug}',
                'samples' => ['{id}' => '1'],
            ],
            'angle placeholder' => [
                'template' => '/admin/api/framework/groups/<id>',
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
                'template' => '/records/{id}',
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
        $this->excludeTestOnlySubclasses();
        $group = Group::create(['Title' => 'Matrix sample']);
        $group->write();
        $route = [
            'method' => 'GET',
            'template' => '/admin/api/framework/groups/{id}',
            'writesLive' => false,
            'schema' => 'record',
            'body' => null,
        ];
        $shared = ['{id}@framework/groups' => (string) $group->ID];
        $overridden = $this->permissionMatrix([$route + ['samples' => ['{id}@framework/groups' => '999999']]], ['administrator'], $shared);
        $this->assertSame(['GET /admin/api/framework/groups/{id} administrator 404'], $overridden);
        $kept = $this->permissionMatrix([$route + ['samples' => ['{other}' => 'x']]], ['administrator'], $shared);
        $this->assertSame(['GET /admin/api/framework/groups/{id} administrator 200'], $kept);
    }

    public function testTheMatrixThrowsOnARouteWhoseTemplateItCannotFill(): void
    {
        $route = [
            'method' => 'GET',
            'template' => '/admin/api/framework/groups/{slug}',
            'writesLive' => false,
            'schema' => 'record',
            'body' => null,
        ];
        $this->expectException(Exception::class);
        $this->expectExceptionMessage('/admin/api/framework/groups/{slug}');
        $this->permissionMatrix([$route], ['administrator'], ['{id}@framework/groups' => '3']);
    }
}
