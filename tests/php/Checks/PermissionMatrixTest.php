<?php

namespace SilverStripe\Admin\Tests\Checks;

use Exception;
use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Versioned\Versioned;

class PermissionMatrixTest extends ApiTestCase
{
    use PermissionMatrix;

    private const ROLES = ['administrator', 'editor', 'viewer', 'no-permissions', 'anonymous'];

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
        $lines = $this->permissionMatrix(RouteSources::all(), self::ROLES, ['{id}' => $this->firstID()]);
        $this->writePermissionMatrix($lines);
        $this->assertCount(count(RouteSources::all()) * 5, $lines);
        $sorted = $lines;
        sort($sorted);
        $this->assertSame($sorted, $lines);
        $this->assertSame(self::EXPECTED, $this->jigCheckLines($lines));
        foreach ($lines as $line) {
            $this->assertMatchesRegularExpression(
                '/^[A-Z]+ \S+ (administrator|editor|viewer|no-permissions|anonymous) \d{3}( rows=\d+)?$/',
                $line
            );
            $isListRoute = str_starts_with($line, 'GET /jig-check/records ');
            $this->assertSame($isListRoute, str_contains($line, ' rows='));
        }
    }

    public function testCellsDoNotDependOnTheirOrderAndWriteCellsLeaveNothingBehind(): void
    {
        $id = $this->firstID();
        $reversed = $this->permissionMatrix(array_reverse(RouteSources::all()), array_reverse(self::ROLES), ['{id}' => $id]);
        $forward = $this->permissionMatrix(RouteSources::all(), self::ROLES, ['{id}' => $id]);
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
