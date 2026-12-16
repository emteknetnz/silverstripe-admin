<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\Admin\Tests\Checks\ConformanceCheck;
use SilverStripe\Admin\Tests\Checks\RouteSources;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Security\Group;
use SilverStripe\Security\Member;
use SilverStripe\Security\PermissionRole;

class ConformanceTest extends ApiTestCase
{
    use ConformanceCheck;

    protected $usesDatabase = true;

    private const SAMPLES_FILE = __DIR__ . '/../../../../../../jig/route-samples.json';

    public function testEveryRouteConformsAsTheAdministratorAndTheEditor(): void
    {
        $this->expectProbeLog('warning', '/"Permissions" is a SilverStripe\\\\Security\\\\PermissionCheckboxSetField_Readonly/');
        $this->expectProbeLog('warning', '/"LoginSessions" is a SilverStripe\\\\SessionManager\\\\FormFields\\\\SessionManagerField/');
        $samples = json_decode(file_get_contents(ConformanceTest::SAMPLES_FILE), true, flags: JSON_THROW_ON_ERROR);
        $this->createSampleRecords($samples);
        $routes = array_values(array_filter(
            RouteSources::all(),
            fn (array $route) => !str_starts_with($route['template'], '/jig-check/')
        ));
        $failures = $this->conformanceFailures($routes, ['administrator', 'editor'], $samples);
        if ($failures !== []) {
            $this->fail(implode("\n", $failures));
        }
        $this->assertSame([], $failures);
    }

    private function createSampleRecords(array $samples): void
    {
        $records = [
            '{id}@framework/members' => Member::create(['Email' => 'conformance-sample@example.com']),
            '{id}@framework/groups' => Group::create(['Title' => 'Conformance sample']),
            '{id}@framework/permission-roles' => PermissionRole::create(['Title' => 'Conformance sample']),
        ];
        foreach ($records as $key => $record) {
            $record->ID = (int) $samples[$key];
            $record->write(false, true);
        }
    }
}
