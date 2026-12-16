<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Security\Group;

class ConformanceCheckTest extends ApiTestCase
{
    use ConformanceCheck;

    protected $usesDatabase = true;

    private function menuRoute(string $schema): array
    {
        return [
            'method' => 'GET',
            'template' => '/admin/api/admin/menu',
            'list' => false,
            'writesLive' => false,
            'schema' => $schema,
            'body' => null,
        ];
    }

    public function testAResponseThatDoesNotConformNamesTheTemplateTheRoleAndTheSchema(): void
    {
        $failures = $this->conformanceFailures([$this->menuRoute('record')], ['administrator'], ['{id}' => '1']);
        $this->assertCount(1, $failures);
        $this->assertStringStartsWith('GET /admin/api/admin/menu administrator: ', $failures[0]);
        $this->assertStringContainsString('record', $failures[0]);
        $this->assertStringContainsString('[required]', $failures[0]);
        $this->assertStringNotContainsString("\n", $failures[0]);
    }

    public function testAResponseThatConformsGivesNoFailure(): void
    {
        $this->assertSame([], $this->conformanceFailures([$this->menuRoute('menu')], ['administrator'], ['{id}' => '1']));
    }

    public function testAWriteCellIsRolledBack(): void
    {
        $group = Group::create(['Title' => 'Before']);
        $group->write();
        $route = [
            'method' => 'PATCH',
            'template' => '/admin/api/framework/groups/{id}',
            'list' => false,
            'writesLive' => false,
            'schema' => 'record',
            'body' => ['Title' => 'After'],
        ];
        $failures = $this->conformanceFailures([$route], ['administrator', 'editor'], ['{id}' => (string) $group->ID]);
        $this->assertSame([], $failures);
        $this->assertSame('Before', Group::get()->byID($group->ID)->Title);
    }
}
