<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Admin\Tests\Checks\ConformanceCheck;
use SilverStripe\Admin\Tests\Checks\RouteSources;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Assets\Dev\TestAssetStore;
use SilverStripe\Assets\Folder;
use SilverStripe\CMS\Model\SiteTree;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\PermissionRole;

class ConformanceTest extends ApiTestCase
{
    use ConformanceCheck;

    protected $usesDatabase = true;

    private const SAMPLES_FILE = __DIR__ . '/../../../../../../jig/route-samples.json';

    protected function setUp(): void
    {
        parent::setUp();
        TestAssetStore::activate(ConformanceTest::class);
    }

    protected function tearDown(): void
    {
        TestAssetStore::reset();
        parent::tearDown();
    }

    public function testEveryRouteConformsAsTheAdministratorAndTheEditor(): void
    {
        $samples = json_decode(file_get_contents(ConformanceTest::SAMPLES_FILE), true, flags: JSON_THROW_ON_ERROR);
        $this->excludeTestOnlySubclasses();
        $routes = array_values(array_filter(
            RouteSources::all(),
            fn (array $route) => !str_starts_with($route['template'], '/jig-check/')
        ));
        $this->createSampleRecords($samples);
        $this->createChildSampleRecords($routes, $samples);
        $failures = $this->conformanceFailures($routes, ['administrator', 'editor'], $samples);
        if ($failures !== []) {
            $this->fail(implode("\n", $failures));
        }
        $this->assertSame([], $failures);
        $getRoutes = array_values(array_filter($routes, fn (array $route) => $route['method'] === 'GET'));
        $lines = $this->permissionMatrix($getRoutes, ['administrator'], $samples);
        $this->assertCount(count($getRoutes), $lines);
        $loginSessions = 'GET /admin/api/session-manager/login-sessions administrator 400';
        $this->assertContains($loginSessions, $lines);
        $unreadable = array_values(array_filter(
            $lines,
            fn (string $line) => $line !== $loginSessions && !preg_match('/ administrator [123]\d\d( |$)/', $line)
        ));
        $this->assertSame([], $unreadable);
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

    private function createSampleRecords(array $samples): void
    {
        $records = [
            '{id}@framework/members' => Member::create(['Email' => 'conformance-sample@example.com']),
            '{id}@framework/groups' => Group::create(['Title' => 'Conformance sample']),
            '{id}@framework/permission-roles' => PermissionRole::create(['Title' => 'Conformance sample']),
            '{id}@cms/pages' => SiteTree::create(['Title' => 'Conformance sample']),
            '{id}@assets/files' => Folder::create(['Name' => 'conformance-sample']),
        ];
        if ($samples['{child}@framework/groups'] !== $samples['{id}@framework/members']) {
            $records['{child}@framework/groups'] = Member::create(['Email' => 'conformance-child@example.com']);
        }
        foreach ($records as $key => $record) {
            $record->ID = (int) $samples[$key];
            $record->write(false, true);
            if ($record instanceof Folder) {
                // A folder has no publish step, so a real one is on the live stage too
                $record->publishSingle();
            }
        }
        $page = SiteTree::get()->byID((int) $samples['{id}@cms/pages']);
        while ($page->Version < (int) $samples['{child}@cms/pages']) {
            $page->Title = 'Conformance sample ' . $page->Version;
            $page->write();
        }
    }
}
