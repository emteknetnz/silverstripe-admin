<?php

namespace SilverStripe\Admin\Tests\Api;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Tests\Api\ListTest\ListFixtures;
use SilverStripe\Admin\Tests\Api\ListTest\ListFormQueryRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListHookedRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListRecord;
use SilverStripe\Admin\Tests\Api\ListTest\ListVersionedRecord;
use SilverStripe\Admin\Tests\Contract\ApiTestCase;
use SilverStripe\Control\HTTPResponse;

class ListQueryCountTest extends ApiTestCase
{
    protected $usesDatabase = true;

    protected static $extra_dataobjects = ListFixtures::CLASSES;

    protected function setUp(): void
    {
        parent::setUp();
        ListFixtures::serve();
    }

    private function createRows(string $class, int $count, bool $publish): void
    {
        for ($i = 0; $i < $count; $i++) {
            $record = $class::create(['Title' => "Row $i"]);
            $record->write();
            if ($publish) {
                $record->publishSingle();
            }
        }
    }

    private function readList(string $url): array
    {
        $response = $this->apiGet($url, 'paged-list');
        $this->assertStatus(200, $response);
        return json_decode((string) $response->getBody(), true);
    }

    private function queryCountOf(HTTPResponse $response): int
    {
        $id = $response->getHeader('X-Request-Id');
        foreach (Probe::collected() as $line) {
            if ($line['type'] === 'request' && ($line['rid'] ?? null) === $id) {
                return $line['queryCount'];
            }
        }
        $this->fail("No request line in the probe for request $id");
    }

    private function readCounted(string $url): array
    {
        $response = $this->apiGet($url, 'paged-list');
        $this->assertStatus(200, $response);
        return [json_decode((string) $response->getBody(), true), $this->queryCountOf($response)];
    }

    public static function provideQueryCountDoesNotGrowWithRows(): array
    {
        return [
            'default hook' => [
                'class' => ListRecord::class,
                'resource' => 'records',
                'publish' => false,
            ],
            'filterApiViewable hook' => [
                'class' => ListHookedRecord::class,
                'resource' => 'hooked-records',
                'publish' => false,
            ],
            'versioned rows with status' => [
                'class' => ListVersionedRecord::class,
                'resource' => 'versioned-records',
                'publish' => true,
            ],
            'form that queries' => [
                'class' => ListFormQueryRecord::class,
                'resource' => 'form-query-records',
                'publish' => false,
            ],
        ];
    }

    #[DataProvider('provideQueryCountDoesNotGrowWithRows')]
    public function testQueryCountDoesNotGrowWithRows(string $class, string $resource, bool $publish): void
    {
        $url = 'admin/api/list-test/' . $resource;
        $this->createRows($class, 2, $publish);
        $this->actAs('administrator');
        $this->readList($url);
        [$small, $smallCount] = $this->readCounted($url);
        $this->createRows($class, 8, $publish);
        [$large, $largeCount] = $this->readCounted($url);
        $this->assertCount(2, $small['items']);
        $this->assertCount(10, $large['items']);
        $this->assertGreaterThan(0, $smallCount);
        $this->assertSame($smallCount, $largeCount);
        if ($publish) {
            $this->assertSame(['published'], array_unique(array_column(array_column($large['items'], 'meta'), 'status')));
        }
    }
}
