<?php

namespace SilverStripe\Admin\Tests\Checks;

use PHPUnit\Framework\AssertionFailedError;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\Director;
use SilverStripe\Versioned\Versioned;

class RoundTripTest extends ApiTestCase
{
    use RoundTripAssertions;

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

    private function draftRecord(int $id): JigCheckRecord
    {
        return Versioned::get_by_stage(JigCheckRecord::class, Versioned::DRAFT)->byID($id);
    }

    public function testRoundTripPassesOverEveryRouteWithGetAndPatch(): void
    {
        $this->actAs('editor');
        $id = $this->firstID();
        $getRoutes = [];
        $patchRoutes = [];
        foreach (RouteSources::all() as $route) {
            if ($route['method'] === 'GET') {
                $getRoutes[$route['template']] = $route;
            } elseif ($route['method'] === 'PATCH') {
                $patchRoutes[$route['template']] = $route;
            }
        }
        $templates = array_keys(array_intersect_key($getRoutes, $patchRoutes));
        $this->assertNotEmpty($templates);
        $this->assertContains('/jig-check/records/{id}', $templates);
        foreach ($templates as $template) {
            $url = ltrim(str_replace('{id}', (string) $id, $template), '/');
            $this->assertRoundTrip(
                $url,
                'PATCH',
                $url,
                $getRoutes[$template]['schema'],
                array_keys($patchRoutes[$template]['body'])
            );
        }
        $record = $this->draftRecord($id);
        $this->assertSame('First record', $record->Title);
        $this->assertSame('First content', $record->Content);
        $this->assertSame('code-one', $record->Code);
    }

    public function testMutatingWriteFailsNamingTableAndColumn(): void
    {
        $this->actAs('editor');
        $id = $this->firstID();
        try {
            $this->assertRoundTrip("jig-check/records/$id", 'PATCH', "jig-check/records/$id?mutate=1", 'test:jig-check-record', ['title', 'content']);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('JigCheckRecord.Code', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord.LastEdited', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord.Version', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord_Versions', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord.Title', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord.Content', $e->getMessage());
            return;
        }
        $this->fail('The mutating round trip did not fail.');
    }

    public function testWrittenKeysComeFromTheGetBody(): void
    {
        $this->actAs('editor');
        $first = $this->firstID();
        $second = $this->idFromFixture(JigCheckRecord::class, 'second');
        try {
            $this->assertRoundTrip("jig-check/records/$first", 'PATCH', "jig-check/records/$second", 'test:jig-check-record', ['title']);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('JigCheckRecord.Title', $e->getMessage());
            $this->assertStringNotContainsString('JigCheckRecord.Content', $e->getMessage());
            $record = $this->draftRecord($second);
            $this->assertSame('First record', $record->Title);
            $this->assertSame('Second content', $record->Content);
            return;
        }
        $this->fail('The round trip to another record did not fail.');
    }

    public function testWriteThatDoesNotAnswer200Fails(): void
    {
        $this->actAs('viewer');
        $id = $this->firstID();
        try {
            $this->assertRoundTrip("jig-check/records/$id", 'PATCH', "jig-check/records/$id", 'test:jig-check-record', ['title', 'content']);
        } catch (AssertionFailedError $e) {
            $this->assertStringContainsString('403', $e->getMessage());
            return;
        }
        $this->fail('The forbidden write did not fail.');
    }

    public function testRoundTripBreakMakesTheRoundTripCompareNothing(): void
    {
        $original = getenv('SS_JIG_SABOTAGE');
        putenv('SS_JIG_SABOTAGE=round-trip');
        try {
            $this->actAs('editor');
            $id = $this->firstID();
            $this->assertRoundTrip("jig-check/records/$id", 'PATCH', "jig-check/records/$id?mutate=1", 'test:jig-check-record', ['title', 'content']);
            $this->assertStringStartsWith('mutated-', $this->draftRecord($id)->Code);
        } finally {
            putenv($original === false ? 'SS_JIG_SABOTAGE' : 'SS_JIG_SABOTAGE=' . $original);
        }
    }
}
