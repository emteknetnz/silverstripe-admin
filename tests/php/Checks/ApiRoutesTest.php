<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Dev\SapphireTest;

class ApiRoutesTest extends SapphireTest
{
    protected $usesDatabase = false;

    private const RESOURCES = ['framework/members', 'framework/groups', 'framework/permission-roles'];

    private function labels(): array
    {
        return array_map(fn (array $route) => $route['method'] . ' ' . $route['template'], ApiRoutes::routes());
    }

    public function testBothRouteSourcesAreConfigured(): void
    {
        $sources = RouteSources::config()->get('sources');
        $this->assertContains(JigCheckRoutes::class, $sources);
        $this->assertContains(ApiRoutes::class, $sources);
    }

    public function testTheListHoldsEveryServedRoute(): void
    {
        $expected = [
            'GET /admin/api',
            'GET /admin/api/admin/menu',
            'GET /admin/api/framework/sudo-mode',
            'POST /admin/api/framework/sudo-mode',
            'POST /admin/api/framework/members/{id}:change-password',
            'POST /admin/api/framework/members/{id}:set-password',
            'POST /admin/api/framework/members/{id}:unlock',
            'POST /admin/api/framework/members:password-strength',
            'GET /admin/api/siteconfig/site-config',
            'PATCH /admin/api/siteconfig/site-config',
            'GET /admin/api/siteconfig/site-config/schema',
        ];
        foreach (ApiRoutesTest::RESOURCES as $resource) {
            array_push(
                $expected,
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
            'PATCH /admin/api/framework/members',
            'POST /admin/api/framework/members/{id}:password-strength',
        ];
        $this->assertSame([], array_values(array_intersect($forbidden, $this->labels())));
    }

    public function testNoRouteRepeatsAndEveryTemplateIsAnApiTemplateWithOnlyIdPlaceholders(): void
    {
        $labels = $this->labels();
        $this->assertSame(array_values(array_unique($labels)), $labels);
        foreach (ApiRoutes::routes() as $route) {
            $this->assertStringStartsWith('/admin/api', $route['template']);
            $this->assertDoesNotMatchRegularExpression('/[{<]/', str_replace('{id}', '', $route['template']));
        }
    }

    public function testEachRouteHasTheEntryShapeTheChecksRead(): void
    {
        $lists = [
            'GET /admin/api/framework/members',
            'GET /admin/api/framework/groups',
            'GET /admin/api/framework/permission-roles',
        ];
        $bodyRoutes = ['POST /admin/api/framework/members', 'POST /admin/api/framework/groups', 'POST /admin/api/framework/permission-roles'];
        foreach (ApiRoutes::routes() as $route) {
            $label = $route['method'] . ' ' . $route['template'];
            $this->assertSame([], array_diff(['method', 'template', 'list', 'writesLive', 'schema', 'body'], array_keys($route)));
            $this->assertSame([], array_diff(array_keys($route), ['method', 'template', 'list', 'writesLive', 'schema', 'body', 'samples']));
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
            'POST /admin/api/framework/members:password-strength' => 'password-strength',
            'GET /admin/api/siteconfig/site-config' => 'record',
            'PATCH /admin/api/siteconfig/site-config' => 'record',
        ];
        foreach (ApiRoutesTest::RESOURCES as $resource) {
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
}
