<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Dev\SapphireTest;

class RouteSourcesTest extends SapphireTest
{
    use AppResourceRoutes;

    protected $usesDatabase = false;

    public function testTemplatesMatchTheContractSnapshotRoutes(): void
    {
        $snapshot = file_get_contents(__DIR__ . '/../../contract/snapshot.txt');
        $this->assertMatchesRegularExpression('/^# routes$/m', $snapshot);
        $snapshotTemplates = [];
        $inRoutes = false;
        foreach (explode("\n", $snapshot) as $line) {
            if ($line === '# routes') {
                $inRoutes = true;
            } elseif (str_starts_with($line, '# ')) {
                $inRoutes = false;
            } elseif ($inRoutes) {
                foreach (preg_split('/\s+/', trim($line)) as $word) {
                    if (str_starts_with($word, '/')) {
                        $snapshotTemplates[] = $word;
                        break;
                    }
                }
            }
        }
        $this->assertNotEmpty(RouteSources::all());
        $sourceTemplates = [];
        foreach (RouteSources::all() as $route) {
            if (!RouteSourcesTest::isAppRoute($route['template'])) {
                $sourceTemplates[] = $route['template'];
            }
        }
        $snapshotTemplates = array_unique($snapshotTemplates);
        $sourceTemplates = array_unique($sourceTemplates);
        sort($snapshotTemplates);
        sort($sourceTemplates);
        $this->assertSame($snapshotTemplates, $sourceTemplates);
    }

    public function testTheSnapshotRoutesSectionIsTheSortedRouteList(): void
    {
        $lines = [];
        $inRoutes = false;
        foreach (explode("\n", file_get_contents(__DIR__ . '/../../contract/snapshot.txt')) as $line) {
            if ($line === '# routes') {
                $inRoutes = true;
            } elseif (str_starts_with($line, '# ')) {
                $inRoutes = false;
            } elseif ($inRoutes && $line !== '') {
                $lines[] = $line;
            }
        }
        $this->assertNotEmpty($lines);
        foreach ($lines as $line) {
            $this->assertMatchesRegularExpression('/^(GET|POST|PUT|PATCH|DELETE) \/\S+$/', $line);
        }
        $sorted = $lines;
        sort($sorted, SORT_STRING);
        $this->assertSame($sorted, $lines);
        $this->assertSame(array_values(array_unique($lines)), $lines);
        $expected = [];
        foreach (RouteSources::all() as $route) {
            if (!RouteSourcesTest::isAppRoute($route['template'])) {
                $expected[] = $route['method'] . ' ' . $route['template'];
            }
        }
        $expected = array_unique($expected);
        sort($expected, SORT_STRING);
        $this->assertSame(array_values($expected), $lines);
    }

    public function testTheSnapshotRoutesNameOnlyResourcesWhoseClassIsUnderVendor(): void
    {
        $kept = [];
        $offending = [];
        $inRoutes = false;
        foreach (explode("\n", file_get_contents(__DIR__ . '/../../contract/snapshot.txt')) as $line) {
            if ($line === '# routes') {
                $inRoutes = true;
            } elseif (str_starts_with($line, '# ')) {
                $inRoutes = false;
            } elseif ($inRoutes && $line !== '') {
                $template = explode(' ', $line)[1];
                if (RouteSourcesTest::servedClassFile($template) === null) {
                    continue;
                }
                $kept[] = $line;
                if (RouteSourcesTest::isAppRoute($template)) {
                    $offending[] = $line;
                }
            }
        }
        $this->assertNotEmpty($kept);
        $this->assertSame([], $offending);
    }
}
