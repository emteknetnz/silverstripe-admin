<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Versioned\Versioned;

class PermissionMatrixTest extends ApiTestCase
{
    use PermissionMatrix;

    private const ROLES = ['administrator', 'editor', 'viewer', 'no-permissions', 'anonymous'];

    private const EXPECTED = [
        'GET /jig-check/records administrator 200',
        'GET /jig-check/records anonymous 401',
        'GET /jig-check/records editor 200',
        'GET /jig-check/records no-permissions 200',
        'GET /jig-check/records viewer 200',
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
        ]);
    }

    private function firstID(): int
    {
        return $this->idFromFixture(JigCheckRecord::class, 'first');
    }

    private function jigCheckLines(array $lines): array
    {
        return array_values(array_filter($lines, fn (string $line) => str_contains($line, ' /jig-check/')));
    }

    public function testMatrixOverEveryRouteAsEveryRoleHoldsTheExpectedCells(): void
    {
        $lines = $this->permissionMatrix(RouteSources::all(), self::ROLES, $this->firstID());
        $this->writePermissionMatrix($lines);
        $this->assertCount(count(RouteSources::all()) * 5, $lines);
        $sorted = $lines;
        sort($sorted);
        $this->assertSame($sorted, $lines);
        $this->assertSame(self::EXPECTED, $this->jigCheckLines($lines));
        foreach ($lines as $line) {
            $this->assertMatchesRegularExpression(
                '/^[A-Z]+ \S+ (administrator|editor|viewer|no-permissions|anonymous) \d{3}$/',
                $line
            );
        }
    }

    public function testCellsDoNotDependOnTheirOrderAndWriteCellsLeaveNothingBehind(): void
    {
        $id = $this->firstID();
        $reversed = $this->permissionMatrix(array_reverse(RouteSources::all()), array_reverse(self::ROLES), $id);
        $forward = $this->permissionMatrix(RouteSources::all(), self::ROLES, $id);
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
        $lines = $this->permissionMatrix($publish, ['administrator'], $id);
        $this->assertSame(['POST /jig-check/records/{id}/publish administrator 200'], $lines);
        $this->assertNull(Versioned::get_by_stage(JigCheckRecord::class, Versioned::LIVE)->byID($id));
    }
}
