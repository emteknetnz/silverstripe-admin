<?php

namespace SilverStripe\Admin\Tests\Checks;

use LogicException;
use PHPUnit\Framework\Attributes\DataProvider;
use ReflectionProperty;
use SilverStripe\Core\Config\Config;
use SilverStripe\Dev\SapphireTest;

class ApiRoutesTest extends SapphireTest
{
    use AppResourceRoutes;

    protected $usesDatabase = false;

    private const RESOURCES = ['framework/members', 'framework/groups', 'framework/permission-roles', 'cms/pages', 'assets/files'];

    private function labels(): array
    {
        return array_map(fn (array $route) => $route['method'] . ' ' . $route['template'], ApiRoutes::routes());
    }

    public function testTheRealRoutesAreTheOnlyRouteSource(): void
    {
        $this->assertSame([ApiRoutes::class], RouteSources::config()->get('sources'));
    }

    public function testTheListHoldsEveryServedRoute(): void
    {
        $expected = [
            'GET /admin/api',
            'GET /admin/api/admin/menu',
            'GET /admin/api/framework/sudo-mode',
            'POST /admin/api/framework/sudo-mode',
            'GET /admin/api/framework/tokens',
            'POST /admin/api/framework/tokens',
            'DELETE /admin/api/framework/tokens/{id}',
            'POST /admin/api/framework/members/{id}:change-password',
            'POST /admin/api/framework/members/{id}:set-password',
            'POST /admin/api/framework/members/{id}:unlock',
            'POST /admin/api/framework/members:password-strength',
            'GET /admin/api/siteconfig/site-config',
            'PATCH /admin/api/siteconfig/site-config',
            'GET /admin/api/siteconfig/site-config/schema',
            'GET /admin/api/framework/groups/{id}/members',
            'PUT /admin/api/framework/groups/{id}/members/{child}',
            'DELETE /admin/api/framework/groups/{id}/members/{child}',
            'POST /admin/api/framework/groups/{id}/members',
            'GET /admin/api/framework/groups/{id}/members/types',
            'PATCH /admin/api/framework/groups/{id}/members',
            'POST /admin/api/framework/members:unlock',
            'GET /admin/api/cms/pages/types',
            'GET /admin/api/cms/pages/{id}/types',
            'GET /admin/api/cms/pages/{id}/children',
            'POST /admin/api/cms/pages/{id}/children',
            'POST /admin/api/cms/pages:suggest-url-segment',
            'POST /admin/api/assets/files/{id}/content',
            'GET /admin/api/cms/pages/{id}/anchors',
            'POST /admin/api/cms/pages/{id}:publish',
            'POST /admin/api/cms/pages/{id}:unpublish',
            'POST /admin/api/cms/pages/{id}:archive',
            'POST /admin/api/cms/pages/{id}:duplicate',
            'POST /admin/api/cms/pages/{id}:move',
            'POST /admin/api/cms/pages/{id}:rollback',
            'GET /admin/api/cms/pages/{id}/versions',
            'GET /admin/api/cms/pages/{id}/versions/{child}',
            'GET /admin/api/versioned/archive',
            'POST /admin/api/versioned/archive:restore',
            'POST /admin/api/cms/pages:publish',
            'POST /admin/api/cms/pages:unpublish',
            'POST /admin/api/cms/pages:archive',
            'POST /admin/api/cms/pages:duplicate',
            'POST /admin/api/cms/pages:move',
            'POST /admin/api/assets/files/{id}:publish',
            'POST /admin/api/assets/files/{id}:unpublish',
            'POST /admin/api/assets/files/{id}:archive',
            'POST /admin/api/assets/files/{id}:move',
            'POST /admin/api/assets/files:publish',
            'POST /admin/api/assets/files:unpublish',
            'POST /admin/api/assets/files:archive',
            'POST /admin/api/assets/files:move',
            'POST /admin/api/assets/files:delete-question',
            'GET /admin/api/reports/reports',
            'GET /admin/api/reports/reports/{id}',
            'GET /admin/api/reports/reports/{id}/rows',
            'POST /admin/api/reports/reports/{id}:export',
            'GET /admin/api/session-manager/login-sessions',
            'DELETE /admin/api/session-manager/login-sessions/{id}',
        ];
        foreach (ApiRoutesTest::RESOURCES as $resource) {
            array_push(
                $expected,
                "PATCH /admin/api/$resource",
                "GET /admin/api/$resource",
                "POST /admin/api/$resource",
                "GET /admin/api/$resource/{id}",
                "PATCH /admin/api/$resource/{id}",
                "DELETE /admin/api/$resource/{id}",
                "GET /admin/api/$resource/{id}/schema",
                "GET /admin/api/$resource/new/schema"
            );
        }
        $this->assertSame([], array_values(array_diff($expected, $this->labels())));
    }

    public function testTheListHoldsNoRouteTheResourcesDoNotServe(): void
    {
        $forbidden = [
            'GET /admin/api/siteconfig/site-config/{id}',
            'DELETE /admin/api/siteconfig/site-config',
            'GET /admin/api/siteconfig/site-config/new/schema',
            'POST /admin/api/framework/members/{id}:password-strength',
            'GET /admin/api/session-manager/login-sessions/{id}',
            'PATCH /admin/api/session-manager/login-sessions/{id}',
            'POST /admin/api/session-manager/login-sessions',
            'GET /admin/api/cms/pages/{id}/viewer-groups',
            'GET /admin/api/assets/files/{id}/viewer-groups',
            'GET /admin/api/cms/pages/{id}/link-tracking',
            'GET /admin/api/cms/pages/{id}/virtual-pages',
            'GET /admin/api/framework/members/{id}/groups',
            'GET /admin/api/framework/groups/{id}/groups',
            'GET /admin/api/framework/permission-roles/{id}/groups',
            'GET /admin/api/siteconfig/site-config/viewer-groups',
            'GET /admin/api/framework/groups/{id}/members/new/schema',
            'GET /admin/api/cms/pages/new/schema?variant=settings',
            'POST /admin/api/framework/members:change-password',
            'POST /admin/api/framework/members:set-password',
        ];
        $this->assertSame([], array_values(array_intersect($forbidden, $this->labels())));
    }

    /**
     * The expected entry of each relation route and variant route, by label. The body is null, 'record' for a
     * non-empty array, or 'items' for an array with the key items.
     *
     * @return array<string, array{schema: string, isList: bool, body: ?string, writesLive: ?bool, writesLiveLike: ?string}>
     */
    private static function relationAndVariantRoutes(): array
    {
        $groups = '/admin/api/framework/groups/{id}';
        $pages = '/admin/api/cms/pages/{id}';
        $files = '/admin/api/assets/files/{id}';
        $entries = [];
        $relation = function (string $base, string $segment, string $suffix) use (&$entries): void {
            $entries["GET $base/$segment$suffix"] = ['schema' => 'paged-list', 'isList' => true, 'body' => null, 'writesLive' => false, 'writesLiveLike' => null];
            $entries["POST $base/$segment$suffix"] = ['schema' => 'record', 'isList' => false, 'body' => 'record', 'writesLive' => null, 'writesLiveLike' => null];
            $entries["GET $base/$segment/types$suffix"] = ['schema' => 'type-list', 'isList' => false, 'body' => null, 'writesLive' => false, 'writesLiveLike' => null];
            $entries["PATCH $base/$segment$suffix"] = ['schema' => 'relation-batch-result', 'isList' => false, 'body' => 'items', 'writesLive' => null, 'writesLiveLike' => null];
            $entries["PUT $base/$segment/{child}$suffix"] = ['schema' => 'record', 'isList' => false, 'body' => null, 'writesLive' => null, 'writesLiveLike' => null];
            $entries["DELETE $base/$segment/{child}$suffix"] = ['schema' => 'record', 'isList' => false, 'body' => null, 'writesLive' => null, 'writesLiveLike' => null];
        };
        $relation($groups, 'roles', '');
        foreach ([[$pages, '?variant=settings'], [$files, '?variant=file-editor']] as [$base, $suffix]) {
            foreach (['viewer-groups', 'editor-groups', 'viewer-members', 'editor-members'] as $segment) {
                $relation($base, $segment, $suffix);
            }
            $entries["GET $base$suffix"] = ['schema' => 'record', 'isList' => false, 'body' => null, 'writesLive' => false, 'writesLiveLike' => null];
            $entries["PATCH $base$suffix"] = ['schema' => 'record', 'isList' => false, 'body' => 'record', 'writesLive' => null, 'writesLiveLike' => "PATCH $base"];
            $entries["GET $base/schema$suffix"] = ['schema' => 'form-schema', 'isList' => false, 'body' => null, 'writesLive' => false, 'writesLiveLike' => null];
        }
        return $entries;
    }

    public function testTheListHoldsTheTemplateOfEveryOfferedRelationAndEveryVariant(): void
    {
        $labels = array_keys(ApiRoutesTest::relationAndVariantRoutes());
        $this->assertCount(60, $labels);
        $this->assertSame([], array_values(array_diff($labels, $this->labels())));
    }

    public static function provideEachRelationAndVariantRouteHasTheSchemaListFlagAndBodyOfItsKind(): array
    {
        $rows = [];
        foreach (ApiRoutesTest::relationAndVariantRoutes() as $label => $expected) {
            $rows[$label] = ['label' => $label] + $expected;
        }
        return $rows;
    }

    #[DataProvider('provideEachRelationAndVariantRouteHasTheSchemaListFlagAndBodyOfItsKind')]
    public function testEachRelationAndVariantRouteHasTheSchemaListFlagAndBodyOfItsKind(
        string $label,
        string $schema,
        bool $isList,
        ?string $body,
        ?bool $writesLive,
        ?string $writesLiveLike
    ): void {
        $found = null;
        $like = null;
        foreach (ApiRoutes::routes() as $route) {
            $routeLabel = $route['method'] . ' ' . $route['template'];
            if ($routeLabel === $label) {
                $found = $route;
            }
            if ($routeLabel === $writesLiveLike) {
                $like = $route;
            }
        }
        $this->assertNotNull($found);
        $this->assertSame($schema, $found['schema']);
        $this->assertSame($isList, $found['list']);
        if ($body === null) {
            $this->assertNull($found['body']);
        } else {
            $this->assertIsArray($found['body']);
            $this->assertNotEmpty($found['body']);
        }
        if ($body === 'items') {
            $this->assertSame(['items'], array_keys($found['body']));
            $this->assertNotEmpty($found['body']['items']);
            $this->assertIsList($found['body']['items']);
        }
        if ($writesLive !== null) {
            $this->assertSame($writesLive, $found['writesLive']);
        }
        if ($writesLiveLike !== null) {
            $this->assertNotNull($like);
            $this->assertSame($like['writesLive'], $found['writesLive']);
        }
    }

    public function testNoRouteRepeatsAndEveryTemplateIsAnApiTemplateWithOnlyIdPlaceholders(): void
    {
        $labels = $this->labels();
        $this->assertSame(array_values(array_unique($labels)), $labels);
        foreach (ApiRoutes::routes() as $route) {
            $this->assertStringStartsWith('/admin/api', $route['template']);
            $this->assertDoesNotMatchRegularExpression('/[{<]/', str_replace(['{id}', '{child}'], '', $route['template']));
        }
    }

    public function testEachRouteHasTheEntryShapeTheChecksRead(): void
    {
        $lists = [
            'GET /admin/api/framework/members',
            'GET /admin/api/framework/groups',
            'GET /admin/api/framework/permission-roles',
            'GET /admin/api/framework/groups/{id}/members',
            'GET /admin/api/cms/pages',
            'GET /admin/api/cms/pages/{id}/children',
            'GET /admin/api/cms/pages/{id}/versions',
            'GET /admin/api/versioned/archive',
            'GET /admin/api/assets/files',
            'GET /admin/api/assets/files/{id}/children',
            'GET /admin/api/assets/files/{id}/versions',
            'GET /admin/api/reports/reports',
            'GET /admin/api/reports/reports/{id}/rows',
            ...array_keys(array_filter(ApiRoutesTest::relationAndVariantRoutes(), fn (array $expected) => $expected['isList'])),
        ];
        $bodyRoutes = [
            'POST /admin/api/framework/members',
            'POST /admin/api/framework/groups',
            'POST /admin/api/framework/permission-roles',
            'POST /admin/api/framework/groups/{id}/members',
            'POST /admin/api/framework/tokens',
            'POST /admin/api/cms/pages',
            'POST /admin/api/cms/pages/{id}/children',
            'POST /admin/api/cms/pages:suggest-url-segment',
            'POST /admin/api/versioned/archive:restore',
            'POST /admin/api/assets/files',
            'POST /admin/api/assets/files/{id}/children',
            ...array_keys(array_filter(ApiRoutesTest::relationAndVariantRoutes(), fn (array $expected, string $label) => str_starts_with($label, 'POST '), ARRAY_FILTER_USE_BOTH)),
        ];
        foreach (ApiRoutes::routes() as $route) {
            if (ApiRoutesTest::isAppRoute($route['template'])) {
                continue;
            }
            $label = $route['method'] . ' ' . $route['template'];
            $this->assertSame([], array_diff(['method', 'template', 'list', 'writesLive', 'schema', 'body'], array_keys($route)));
            $this->assertSame([], array_diff(array_keys($route), ['method', 'template', 'list', 'writesLive', 'schema', 'body', 'headers', 'samples', 'query']));
            $this->assertIsBool($route['list']);
            $this->assertIsBool($route['writesLive']);
            $this->assertSame(in_array($label, $lists, true), $route['list']);
            $this->assertIsString($route['schema']);
            $this->assertFileExists(__DIR__ . '/../../../contract/' . $route['schema'] . '.schema.json');
            if ($route['method'] === 'GET') {
                $this->assertNull($route['body']);
                $this->assertFalse($route['writesLive']);
            }
            if ($route['method'] === 'PATCH' || in_array($label, $bodyRoutes, true)) {
                $this->assertIsArray($route['body']);
                $this->assertNotEmpty($route['body']);
            }
        }
    }

    public function testEachRouteIsCheckedAgainstTheSchemaOfItsKind(): void
    {
        $fixed = [
            'GET /admin/api' => 'api-root',
            'GET /admin/api/admin/menu' => 'menu',
            'GET /admin/api/framework/sudo-mode' => 'sudo-mode',
            'GET /admin/api/framework/tokens' => 'api-token-list',
            'POST /admin/api/framework/tokens' => 'api-token',
            'POST /admin/api/framework/members:password-strength' => 'password-strength',
            'GET /admin/api/siteconfig/site-config' => 'record',
            'PATCH /admin/api/siteconfig/site-config' => 'record',
            'GET /admin/api/framework/groups/{id}/members' => 'paged-list',
            'POST /admin/api/framework/groups/{id}/members' => 'record',
            'GET /admin/api/framework/groups/{id}/members/types' => 'type-list',
            'PATCH /admin/api/framework/groups/{id}/members' => 'relation-batch-result',
            'POST /admin/api/framework/members:unlock' => 'batch-operation-result',
            'GET /admin/api/cms/pages/types' => 'type-list',
            'GET /admin/api/cms/pages/{id}/types' => 'type-list',
            'GET /admin/api/cms/pages/{id}/children' => 'paged-list',
            'POST /admin/api/cms/pages/{id}/children' => 'record',
            'POST /admin/api/cms/pages:suggest-url-segment' => 'url-segment',
            'POST /admin/api/assets/files:delete-question' => 'delete-question',
            'GET /admin/api/reports/reports' => 'plain-list',
            'GET /admin/api/reports/reports/{id}' => 'report-detail',
            'GET /admin/api/reports/reports/{id}/rows' => 'report-rows',
        ];
        foreach (ApiRoutesTest::RESOURCES as $resource) {
            $fixed["PATCH /admin/api/$resource"] = 'list-batch-result';
            $fixed["GET /admin/api/$resource"] = 'paged-list';
            $fixed["GET /admin/api/$resource/{id}"] = 'record';
            $fixed["PATCH /admin/api/$resource/{id}"] = 'record';
        }
        $schemas = [];
        foreach (ApiRoutes::routes() as $route) {
            $schemas[$route['method'] . ' ' . $route['template']] = $route['schema'];
        }
        foreach ($fixed as $label => $schema) {
            $this->assertSame($schema, $schemas[$label] ?? null);
        }
        foreach ($schemas as $label => $schema) {
            if (str_ends_with($label, '/schema')) {
                $this->assertSame('form-schema', $schema);
            }
        }
    }

    public static function provideFilesRoutes(): array
    {
        return [
            'usage' => ['label' => 'GET /admin/api/assets/files/{id}/usage', 'schema' => 'usage-list', 'isList' => false],
            'list' => ['label' => 'GET /admin/api/assets/files', 'schema' => 'paged-list', 'isList' => true],
            'children' => ['label' => 'GET /admin/api/assets/files/{id}/children', 'schema' => 'paged-list', 'isList' => true],
        ];
    }

    #[DataProvider('provideFilesRoutes')]
    public function testFilesRoutes(string $label, string $schema, bool $isList): void
    {
        $found = null;
        foreach (ApiRoutes::routes() as $route) {
            if ($route['method'] . ' ' . $route['template'] === $label) {
                $found = $route;
            }
        }
        $this->assertNotNull($found);
        $this->assertSame($schema, $found['schema']);
        $this->assertSame($isList, $found['list']);
        $this->assertFalse($found['writesLive']);
        $this->assertNull($found['body']);
    }

    public static function providePageOperationAndAnchorsRoutes(): array
    {
        $record = 'POST /admin/api/cms/pages/{id}:';
        $batch = 'POST /admin/api/cms/pages:';
        return [
            'publish' => ['label' => $record . 'publish', 'schema' => 'record', 'writesLive' => true, 'isBatch' => false],
            'unpublish' => ['label' => $record . 'unpublish', 'schema' => 'record', 'writesLive' => true, 'isBatch' => false],
            'archive' => ['label' => $record . 'archive', 'schema' => 'removed-record', 'writesLive' => true, 'isBatch' => false],
            'duplicate' => ['label' => $record . 'duplicate', 'schema' => 'record', 'writesLive' => false, 'isBatch' => false],
            'move' => ['label' => $record . 'move', 'schema' => 'record', 'writesLive' => false, 'isBatch' => false],
            'batch publish' => ['label' => $batch . 'publish', 'schema' => 'batch-operation-result', 'writesLive' => true, 'isBatch' => true],
            'batch unpublish' => ['label' => $batch . 'unpublish', 'schema' => 'batch-operation-result', 'writesLive' => true, 'isBatch' => true],
            'batch archive' => ['label' => $batch . 'archive', 'schema' => 'batch-operation-result', 'writesLive' => true, 'isBatch' => true],
            'batch duplicate' => ['label' => $batch . 'duplicate', 'schema' => 'batch-operation-result', 'writesLive' => false, 'isBatch' => true],
            'batch move' => ['label' => $batch . 'move', 'schema' => 'batch-operation-result', 'writesLive' => false, 'isBatch' => true],
            'anchors' => ['label' => 'GET /admin/api/cms/pages/{id}/anchors', 'schema' => 'anchor-list', 'writesLive' => false, 'isBatch' => false],
        ];
    }

    #[DataProvider('providePageOperationAndAnchorsRoutes')]
    public function testPageOperationAndAnchorsRoutes(string $label, string $schema, bool $writesLive, bool $isBatch): void
    {
        $found = null;
        foreach (ApiRoutes::routes() as $route) {
            if ($route['method'] . ' ' . $route['template'] === $label) {
                $found = $route;
            }
        }
        $this->assertNotNull($found);
        $this->assertSame($schema, $found['schema']);
        $this->assertSame($writesLive, $found['writesLive']);
        $this->assertFalse($found['list']);
        if ($isBatch) {
            $this->assertSame([6], $found['body']['ids']);
            if (str_ends_with($label, ':move')) {
                $this->assertArrayHasKey('ParentID', $found['body']);
            } else {
                $this->assertSame(['ids' => [6]], $found['body']);
            }
        } elseif (str_ends_with($label, ':move')) {
            $this->assertIsArray($found['body']);
            $this->assertArrayHasKey('ParentID', $found['body']);
        } elseif (str_starts_with($label, 'GET')) {
            $this->assertNull($found['body']);
        }
    }

    public function testTheBodyOfABatchRouteNamesTheSampleRecordOfItsResource(): void
    {
        $samples = json_decode(file_get_contents(__DIR__ . '/../../../../../../jig/route-samples.json'), true, flags: JSON_THROW_ON_ERROR);
        $operations = ['change-password', 'set-password', 'unlock'];
        $checked = 0;
        foreach (ApiRoutes::routes() as $route) {
            $template = $route['template'];
            $resource = null;
            if ($route['method'] === 'POST' && preg_match('#^/admin/api/([^/]+/[^/:]+):(.+)$#', $template, $matches) && in_array($matches[2], $operations, true)) {
                $resource = $matches[1];
                $expected = ['ids' => [(int) $samples['{id}@' . $resource]]];
            } elseif ($route['method'] === 'PATCH' && preg_match('#^/admin/api/(framework/[^/]+)$#', $template, $matches)) {
                $resource = $matches[1];
                $this->assertCount(1, $route['body']['items']);
                $this->assertSame((int) $samples['{id}@' . $resource], $route['body']['items'][0]['ID']);
                $expected = null;
            } else {
                continue;
            }
            if ($expected !== null && $matches[2] === 'set-password') {
                $this->assertSame($expected['ids'], $route['body']['ids']);
                $this->assertIsString($route['body']['new']);
            } elseif ($expected !== null) {
                $this->assertSame($expected, $route['body']);
            }
            $this->assertFalse($route['list']);
            $checked++;
        }
        $this->assertSame(4, $checked);
    }

    public function testTheListHoldsTheSchemaAndValidateRouteOfEachLinkForm(): void
    {
        $names = ['editor-external-link', 'editor-email-link', 'editor-phone-link', 'editor-internal-link', 'editor-anchor-link', 'editor-file-link', 'editor-image', 'editor-embed-url', 'editor-embed'];
        $fileForms = ['editor-file-link', 'editor-image'];
        $routes = ApiRoutes::routes();
        $formRoutes = array_filter($routes, fn (array $route) => str_starts_with($route['template'], '/admin/api/admin/forms/'));
        $this->assertCount(18, $formRoutes);
        foreach ($formRoutes as $route) {
            $isFileForm = (bool) array_filter($fileForms, fn (string $name) => str_contains($route['template'], "/$name/") || str_contains($route['template'], "/$name:"));
            $isPlacementForm = str_contains($route['template'], '/editor-embed/') || str_contains($route['template'], '/editor-embed:');
            if ($isFileForm) {
                $this->assertStringStartsWith('context[fileID]=', $route['query']);
            } elseif ($isPlacementForm) {
                $this->assertSame('context[url]=https%3A%2F%2Fembed.example.com%2Fvideo', $route['query']);
            } else {
                $this->assertArrayNotHasKey('query', $route);
            }
        }
        foreach ($names as $name) {
            $schemaRoutes = array_filter($routes, fn (array $route) => $route['method'] === 'GET' && $route['template'] === "/admin/api/admin/forms/$name/schema");
            $this->assertCount(1, $schemaRoutes);
            $route = array_values($schemaRoutes)[0];
            $this->assertSame('form-schema', $route['schema']);
            $this->assertFalse($route['list']);
            $this->assertFalse($route['writesLive']);
            $this->assertNull($route['body']);
            $validateRoutes = array_filter($routes, fn (array $route) => $route['method'] === 'POST' && $route['template'] === "/admin/api/admin/forms/$name:validate");
            $this->assertCount(1, $validateRoutes);
            $route = array_values($validateRoutes)[0];
            $this->assertSame('form-values', $route['schema']);
            $this->assertFalse($route['list']);
            $this->assertFalse($route['writesLive']);
            $this->assertNotNull($route['body']);
            $this->assertTrue(is_array($route['body']) || is_object($route['body']));
        }
    }

    private static function writeBodies(): array
    {
        return [
            'framework/members' => ['FirstName' => 'Conformance', 'Email' => 'conformance-new@example.com'],
            'framework/groups' => ['Title' => 'Conformance'],
            'framework/permission-roles' => ['Title' => 'Conformance'],
            'siteconfig/site-config' => ['Tagline' => 'Conformance'],
            'cms/pages' => ['Title' => 'Conformance'],
            'assets/files' => ['Title' => 'Conformance'],
        ];
    }

    private function findRouteBody(string $method, string $template): ?array
    {
        foreach (ApiRoutes::routes() as $route) {
            if ($route['method'] === $method && $route['template'] === $template) {
                return $route['body'];
            }
        }
        $this->fail("No route $method $template");
    }

    public function testTheDefaultWriteBodiesAreTheConformanceBodies(): void
    {
        $bodies = (new ReflectionProperty(ApiRoutes::class, 'write_bodies'))->getDefaultValue();
        $expected = ApiRoutesTest::writeBodies();
        ksort($bodies);
        ksort($expected);
        $this->assertSame($expected, $bodies);
    }

    public function testTheDefaultCreateBodiesAreTheConformanceBodies(): void
    {
        $bodies = ApiRoutes::config()->get('create_bodies');
        ksort($bodies);
        $this->assertSame([
            'assets/files' => ['ClassName' => 'SilverStripe\\Assets\\Folder', 'Name' => 'Conformance'],
            'cms/pages' => ['ClassName' => 'Page', 'Title' => 'Conformance'],
        ], $bodies);
    }

    public function testTheDefaultSampleRecordsNameTheClassOfEachSampledResource(): void
    {
        $samples = json_decode(file_get_contents(__DIR__ . '/../../../../../../jig/route-samples.json'), true, flags: JSON_THROW_ON_ERROR);
        $records = (new ReflectionProperty(ApiRoutes::class, 'sample_records'))->getDefaultValue();
        $addresses = array_keys($records);
        sort($addresses);
        $this->assertSame(['assets/files', 'cms/pages', 'framework/groups', 'framework/members', 'framework/permission-roles'], $addresses);
        $classes = [
            'framework/members' => 'SilverStripe\\Security\\Member',
            'framework/groups' => 'SilverStripe\\Security\\Group',
            'framework/permission-roles' => 'SilverStripe\\Security\\PermissionRole',
            'cms/pages' => 'SilverStripe\\CMS\\Model\\SiteTree',
            'assets/files' => 'SilverStripe\\Assets\\Folder',
        ];
        foreach ($classes as $address => $className) {
            $this->assertSame($className, $records[$address]['class']);
            $this->assertIsArray($records[$address]['fields']);
            $this->assertNotEmpty($records[$address]['fields']);
            $this->assertArrayHasKey("{id}@$address", $samples);
        }
    }

    public function testAConfiguredWriteBodyReplacesTheUpdateAndCreateBodyOfItsResource(): void
    {
        Config::modify()->merge(ApiRoutes::class, 'write_bodies', ['framework/groups' => ['Title' => 'Configured']]);
        $this->assertSame(['Title' => 'Configured'], $this->findRouteBody('PATCH', '/admin/api/framework/groups/{id}'));
        $this->assertSame(['Title' => 'Configured'], $this->findRouteBody('POST', '/admin/api/framework/groups'));
    }

    public function testAConfiguredCreateBodyReplacesOnlyTheCreateBody(): void
    {
        Config::modify()->merge(ApiRoutes::class, 'create_bodies', ['framework/groups' => ['Title' => 'Created']]);
        $this->assertSame(['Title' => 'Created'], $this->findRouteBody('POST', '/admin/api/framework/groups'));
        $this->assertSame(['Title' => 'Conformance'], $this->findRouteBody('PATCH', '/admin/api/framework/groups/{id}'));
    }

    public function testAServedResourceWithNoConfiguredWriteBodyStopsTheRouteList(): void
    {
        $bodies = ApiRoutesTest::writeBodies();
        unset($bodies['framework/groups']);
        Config::modify()->set(ApiRoutes::class, 'write_bodies', $bodies);
        $this->expectException(LogicException::class);
        $this->expectExceptionMessage('Served resource framework/groups has no write body');
        ApiRoutes::routes();
    }

    public function testEachListResourceHasItsExportRouteWithTheErrorSchema(): void
    {
        foreach (ApiRoutesTest::RESOURCES as $resource) {
            $label = "POST /admin/api/$resource:export";
            $routes = array_values(array_filter(ApiRoutes::routes(), fn (array $route) => $route['method'] . ' ' . $route['template'] === $label));
            $this->assertCount(1, $routes);
            $this->assertSame('error', $routes[0]['schema']);
            $this->assertFalse($routes[0]['list']);
            $this->assertFalse($routes[0]['writesLive']);
            $this->assertNull($routes[0]['body']);
        }
        $this->assertNotContains('POST /admin/api/siteconfig/site-config:export', $this->labels());
    }
}
