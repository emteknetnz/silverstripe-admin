<?php

namespace SilverStripe\Admin\Tests\Checks;

use App\Models\Product;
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
     * names the groups of the test run, so the test checks it by their IDs
     */
    private const EXPECTED_GROUP_LINES = [
        'DELETE /admin/api/framework/groups/{id} administrator 204',
        'DELETE /admin/api/framework/groups/{id} anonymous 401',
        'DELETE /admin/api/framework/groups/{id} editor 404',
        'DELETE /admin/api/framework/groups/{id} no-permissions 404',
        'DELETE /admin/api/framework/groups/{id} viewer 404',
        'GET /admin/api/framework/groups anonymous 401 ids=',
        'GET /admin/api/framework/groups editor 403 ids=',
        'GET /admin/api/framework/groups no-permissions 403 ids=',
        'GET /admin/api/framework/groups viewer 403 ids=',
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
        $records = ApiRoutes::createSampleRecords();
        foreach ($records as $key => $record) {
            $record->ID = (int) $samples[$key];
            $record->write(false, true);
            if ($record instanceof Folder) {
                // A folder has no publish step, so a real one is on the live stage too
                $record->publishSingle();
            }
        }
        $hidden = [
            '{hidden}@cms/pages' => SiteTree::create(),
            '{hidden}@assets/files' => Folder::create(),
        ];
        foreach ($hidden as $key => $record) {
            $record->CanViewType = 'OnlyTheseUsers';
            $record->ParentID = 0;
            $record->ID = (int) $samples[$key];
            $record->write(false, true);
            if ($record instanceof Folder) {
                $record->publishSingle();
            }
        }
    }

    private function sortedIDs(string $class): string
    {
        $ids = array_map('strval', $class::get()->column('ID'));
        sort($ids);
        return implode(',', $ids);
    }

    private function createChildSampleRecords(array $routes, array $samples): void
    {
        $classes = [
            'members' => Member::class,
            'roles' => PermissionRole::class,
            'viewer-groups' => Group::class,
            'editor-groups' => Group::class,
            'viewer-members' => Member::class,
            'editor-members' => Member::class,
        ];
        foreach ($routes as $route) {
            if (!preg_match('#/(members|roles|viewer-groups|editor-groups|viewer-members|editor-members)/\{child\}#', $route['template'], $matches)) {
                continue;
            }
            $id = (int) preg_replace('#^.*/(\d+)(\?.*)?$#', '$1', $this->routeUrl($route, $samples));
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
        $batchKeys = [];
        foreach ($routes as $route) {
            if (in_array($route['schema'], ['list-batch-result', 'batch-operation-result'], true)) {
                $batchKeys[$route['method'] . ' ' . $route['template']] = true;
            }
        }
        foreach ($lines as $line) {
            $this->assertMatchesRegularExpression(
                '/^[A-Z]+ \S+ (administrator|editor|viewer|no-permissions|anonymous) \d{3}'
                    . '( ids=([A-Za-z0-9-]+(,[A-Za-z0-9-]+)*)?| errors=[a-z_]+(,[a-z_]+)*)?$/',
                $line
            );
            preg_match('/^([A-Z]+ \S+) (\S+) (\d{3})/', $line, $parts);
            if (str_contains($line, ' errors=')) {
                $this->assertArrayHasKey($parts[1], $batchKeys);
                $this->assertSame('200', $parts[3]);
                $codes = explode(',', substr($line, strpos($line, ' errors=') + strlen(' errors=')));
                $distinct = array_unique($codes);
                sort($distinct);
                $this->assertSame($distinct, $codes);
            }
            $this->assertSame(isset($listKeys[$parts[1]]), str_contains($line, ' ids='));
            if (str_contains($line, ' ids=')) {
                $ids = explode(',', substr($line, strpos($line, ' ids=') + strlen(' ids=')));
                $sortedIDs = $ids;
                sort($sortedIDs);
                $this->assertSame($sortedIDs, $ids);
            }
            $this->assertDoesNotMatchRegularExpression('/ 5\d\d( |$)/', $line);
            if (str_starts_with(explode(' ', $line)[1], '/admin/api') && $parts[2] === 'anonymous') {
                $this->assertSame('401', $parts[3]);
                if (isset($listKeys[$parts[1]])) {
                    $this->assertStringEndsWith(' ids=', $line);
                }
            }
        }
        $expected = array_merge(PermissionMatrixTest::EXPECTED_API_LINES, [
            'GET /admin/api/framework/members administrator 200 ids=' . $this->sortedIDs(Member::class),
            'GET /admin/api/framework/groups administrator 200 ids=' . $this->sortedIDs(Group::class),
            'GET /admin/api/framework/permission-roles administrator 200 ids=' . $this->sortedIDs(PermissionRole::class),
            'POST /admin/api/cms/pages:move administrator 200',
            'POST /admin/api/cms/pages:rollback administrator 200',
            'PATCH /admin/api/app/products viewer 200 errors=forbidden',
            'PATCH /admin/api/app/products editor 200',
            'PATCH /admin/api/assets/files editor 200 errors=forbidden',
            'PATCH /admin/api/assets/files viewer 200 errors=forbidden',
            'DELETE /admin/api/framework/groups/{id}/members/{child} administrator 204',
            'DELETE /admin/api/framework/groups/{id}/roles/{child} administrator 204',
            'PATCH /admin/api/framework/groups/{id}/members administrator 200',
            'PATCH /admin/api/framework/groups/{id}/roles administrator 200',
        ]);
        foreach ($expected as $line) {
            $this->assertContains($line, $lines);
        }
        foreach ($lines as $line) {
            $this->assertStringStartsNotWith('POST /admin/api/framework/members:change-password ', $line);
            $this->assertStringStartsNotWith('POST /admin/api/framework/members:set-password ', $line);
        }
        $visible = $samples['{id}@cms/pages'];
        $hiddenPage = $samples['{hidden}@cms/pages'];
        $visibleFile = $samples['{id}@assets/files'];
        // The files that the record-less forms are asked for stand at the top level beside the sample folder
        $formFiles = "{$samples['{image}@assets/files']},{$samples['{file}@assets/files']}";
        $hiddenFolder = $samples['{hidden}@assets/files'];
        $this->assertSame(['20', '3'], [$hiddenPage, $hiddenFolder]);
        $hiddenLines = [
            "GET /admin/api/cms/pages administrator 200 ids=$visible,$hiddenPage",
            "GET /admin/api/cms/pages editor 200 ids=$visible",
            "GET /admin/api/cms/pages viewer 200 ids=$visible",
            "GET /admin/api/assets/files administrator 200 ids=$visibleFile,$hiddenFolder,$formFiles",
            "GET /admin/api/assets/files editor 200 ids=$visibleFile,$formFiles",
            "GET /admin/api/assets/files viewer 200 ids=$visibleFile,$formFiles",
            'GET /admin/api/app/products administrator 200 ids=1',
            'GET /admin/api/app/products editor 200 ids=1',
            'GET /admin/api/app/products viewer 200 ids=1',
            'GET /admin/api/cms/pages/{id}/children administrator 200 ids=',
            'GET /admin/api/assets/files/{id}/children administrator 200 ids=',
        ];
        foreach ($hiddenLines as $line) {
            $this->assertContains($line, $lines);
        }
        $batchTemplates = [
            '/admin/api/cms/pages:move',
            '/admin/api/cms/pages:rollback',
        ];
        foreach ($lines as $line) {
            $fields = explode(' ', $line);
            if ($fields[0] === 'POST' && in_array($fields[1], $batchTemplates, true)) {
                $this->assertStringNotContainsString('validation_failed', $line);
            }
        }
        $groups = '/admin/api/framework/groups/{id}';
        $pages = '/admin/api/cms/pages/{id}';
        $files = '/admin/api/assets/files/{id}';
        $segments = ['viewer-groups', 'editor-groups', 'viewer-members', 'editor-members'];
        $variantRoutes = [[$pages, '?variant=settings'], [$files, '?variant=file-editor']];
        $prefixes = ["GET $groups/roles administrator 200 ids="];
        $exact = [
            "GET $groups/roles/types administrator 200",
            "PUT $groups/roles/{child} administrator 204",
        ];
        foreach ($variantRoutes as [$base, $suffix]) {
            foreach ($segments as $segment) {
                $prefixes[] = "GET $base/$segment$suffix administrator 200 ids=";
                $exact[] = "GET $base/$segment/types$suffix administrator 200";
                $exact[] = "PUT $base/$segment/{child}$suffix administrator 204";
                $exact[] = "DELETE $base/$segment/{child}$suffix administrator 204";
                $exact[] = "PATCH $base/$segment$suffix administrator 200";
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
        $unlinked = [];
        foreach (['editor', 'viewer', 'no-permissions'] as $role) {
            foreach (['members', 'roles'] as $segment) {
                $unlinked[] = "DELETE $groups/$segment/{child} $role 404";
                $unlinked[] = "PATCH $groups/$segment $role 404";
            }
            foreach ($variantRoutes as [$base, $suffix]) {
                foreach ($segments as $segment) {
                    $status = $role === 'no-permissions' ? 404 : 403;
                    $unlinked[] = "DELETE $base/$segment/{child}$suffix $role $status";
                    $unlinked[] = "PATCH $base/$segment$suffix $role $status";
                }
            }
        }
        foreach ($unlinked as $line) {
            $this->assertContains($line, $lines);
        }
        $this->assertSame($countsBefore, $this->recordCounts());
        $member = Member::get()->byID(4);
        $this->assertSame('sample@example.com', $member->Email);
        $this->assertSame('Sample', $member->FirstName);
    }

    public function testAListCellNamesTheSortedRawIDsOfItsItems(): void
    {
        $this->excludeTestOnlySubclasses();
        foreach ([20, 6] as $id) {
            $product = Product::create(['Title' => 'Matrix sample ' . $id]);
            $product->ID = $id;
            $product->write(false, true);
        }
        $route = [
            'method' => 'GET',
            'template' => '/admin/api/app/products',
            'list' => true,
            'writesLive' => false,
            'schema' => 'paged-list',
            'body' => null,
        ];
        $lines = $this->permissionMatrix([$route], ['administrator', 'anonymous'], []);
        $this->assertSame(['GET /admin/api/app/products administrator 200 ids=6,20', 'GET /admin/api/app/products anonymous 401 ids='], $lines);
    }

    public function testAListCellWritesAStringIDAsItIs(): void
    {
        $this->excludeTestOnlySubclasses();
        $route = [
            'method' => 'GET',
            'template' => '/admin/api/reports/reports',
            'list' => true,
            'writesLive' => false,
            'schema' => 'plain-list',
            'body' => null,
        ];
        $lines = $this->permissionMatrix([$route], ['administrator'], []);
        $this->assertCount(1, $lines);
        $prefix = 'GET /admin/api/reports/reports administrator 200 ids=';
        $this->assertStringStartsWith($prefix, $lines[0]);
        $ids = explode(',', substr($lines[0], strlen($prefix)));
        $this->assertContains('SilverStripe-CMS-Reports-BrokenLinksReport', $ids);
        $sorted = $ids;
        sort($sorted);
        $this->assertSame($sorted, $ids);
        $this->assertStringNotContainsString('{id}', $lines[0]);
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
        $this->assertSame('Sample', $group->Title);
        $this->assertSame(1, Group::get()->filter('Title', 'Sample')->count());
        $this->assertNull(Group::get()->filter('Title', 'Conformance')->first());
    }

    public function testRelationCellsWithTheLinkDoNotDependOnTheirOrderAndLeaveNoJoinRowBehind(): void
    {
        $this->excludeTestOnlySubclasses();
        $samples = json_decode(file_get_contents(PermissionMatrixTest::SAMPLES_FILE), true, flags: JSON_THROW_ON_ERROR);
        $this->createSampleRecords($samples);
        foreach (PermissionMatrixTest::ROLES as $role) {
            $this->actAs($role);
        }
        $routes = array_values(array_filter(
            RouteSources::all(),
            fn (array $route) => in_array($route['method'], ['DELETE', 'PATCH'], true)
                && str_starts_with($route['template'], '/admin/api/framework/groups/{id}/')
        ));
        $this->assertCount(4, $routes);
        $this->createChildSampleRecords($routes, $samples);
        $group = Group::get()->byID((int) $samples['{id}@framework/groups']);
        $readLinks = function () use ($group): array {
            $members = $group->Members()->column('ID');
            $roles = $group->Roles()->column('ID');
            sort($members);
            sort($roles);
            return [$members, $roles];
        };
        $before = $readLinks();
        $reversed = $this->permissionMatrix(array_reverse($routes), array_reverse(PermissionMatrixTest::ROLES), $samples);
        $forward = $this->permissionMatrix($routes, PermissionMatrixTest::ROLES, $samples);
        $this->assertSame($forward, $reversed);
        $this->assertContains('DELETE /admin/api/framework/groups/{id}/members/{child} administrator 204', $forward);
        $this->assertContains('PATCH /admin/api/framework/groups/{id}/roles administrator 200', $forward);
        $this->assertSame($before, $readLinks());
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

    public static function provideABatchCellNamesTheErrorCodesOfItsItems(): array
    {
        return [
            'list batch with a repeated and an unsorted code' => [
                'method' => 'PATCH',
                'template' => '/admin/api/app/products',
                'schema' => 'list-batch-result',
                'items' => ['missing', 'self', 'missing'],
                'roles' => ['viewer'],
                'expected' => ['PATCH /admin/api/app/products viewer 200 errors=forbidden,not_found'],
            ],
            'list batch with no failed item and refused batches' => [
                'method' => 'PATCH',
                'template' => '/admin/api/app/products',
                'schema' => 'list-batch-result',
                'items' => ['self'],
                'roles' => ['administrator', 'anonymous', 'no-permissions'],
                'expected' => [
                    'PATCH /admin/api/app/products administrator 200',
                    'PATCH /admin/api/app/products anonymous 401',
                    'PATCH /admin/api/app/products no-permissions 403',
                ],
            ],
            'batch operation with an ID that does not exist' => [
                'method' => 'POST',
                'template' => '/admin/api/framework/members:unlock',
                'schema' => 'batch-operation-result',
                'items' => ['missing'],
                'roles' => ['administrator'],
                'expected' => ['POST /admin/api/framework/members:unlock administrator 200 errors=not_found'],
            ],
        ];
    }

    #[DataProvider('provideABatchCellNamesTheErrorCodesOfItsItems')]
    public function testABatchCellNamesTheErrorCodesOfItsItems(
        string $method,
        string $template,
        string $schema,
        array $items,
        array $roles,
        array $expected
    ): void {
        $this->excludeTestOnlySubclasses();
        $product = Product::create(['Title' => 'Matrix sample']);
        $product->write();
        $ids = array_map(fn (string $item, int $index) => $item === 'self' ? $product->ID : 999999 - $index, $items, array_keys($items));
        $body = $schema === 'batch-operation-result'
            ? ['ids' => $ids]
            : ['items' => array_map(fn (int $id) => ['ID' => $id], $ids)];
        $route = [
            'method' => $method,
            'template' => $template,
            'list' => false,
            'writesLive' => false,
            'schema' => $schema,
            'body' => $body,
        ];
        $this->assertSame($expected, $this->permissionMatrix([$route], $roles, []));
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
            'operation of the resource' => [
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
            'collection operation without a placeholder' => [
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
