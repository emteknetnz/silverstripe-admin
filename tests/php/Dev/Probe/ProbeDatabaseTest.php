<?php

namespace SilverStripe\Admin\Tests\Dev\Probe;

use PHPUnit\Framework\Attributes\DataProvider;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Dev\Probe\ProbeDatabase;
use SilverStripe\Control\Director;
use SilverStripe\Dev\FunctionalTest;
use SilverStripe\ORM\Connect\MySQLDatabase;
use SilverStripe\ORM\DB;

class ProbeDatabaseTest extends FunctionalTest
{
    protected $usesDatabase = true;

    private const CALLER_PATTERN = '#^vendor/silverstripe/admin/tests/php/Dev/Probe/ProbeDatabaseTestController\.php:\d+$#';

    protected function setUp(): void
    {
        parent::setUp();
        Director::config()->set('rules', ['probe-database-test' => ProbeDatabaseTestController::class]);
        Probe::startCollecting();
    }

    protected function tearDown(): void
    {
        Probe::stopCollecting();
        parent::tearDown();
    }

    private function requestLine(): array
    {
        $lines = array_values(array_filter(Probe::collected(), fn ($line) => $line['type'] === 'request'));
        $this->assertCount(1, $lines);
        return $lines[0];
    }

    private function queryBySql(array $line, string $sql): ?array
    {
        foreach ($line['queries'] as $query) {
            if ($query['sql'] === $sql) {
                return $query;
            }
        }
        return null;
    }

    public function testConnectionIsProbeDatabase(): void
    {
        $connection = DB::get_conn();
        $this->assertInstanceOf(ProbeDatabase::class, $connection);
        $this->assertInstanceOf(MySQLDatabase::class, $connection);
    }

    public static function provideIsCounted(): array
    {
        return [
            'select' => [
                'sql' => 'SELECT 1',
                'expected' => true,
            ],
            'lower case select with leading spaces' => [
                'sql' => '  select 1',
                'expected' => true,
            ],
            'select of a string that names a keyword' => [
                'sql' => "SELECT 'COMMIT'",
                'expected' => true,
            ],
            'set other than transaction' => [
                'sql' => 'SET NAMES utf8mb4',
                'expected' => true,
            ],
            'savepoint' => [
                'sql' => 'SAVEPOINT nesting1',
                'expected' => false,
            ],
            'lower case savepoint with leading spaces' => [
                'sql' => '  savepoint x',
                'expected' => false,
            ],
            'release savepoint' => [
                'sql' => 'RELEASE SAVEPOINT nesting1',
                'expected' => false,
            ],
            'rollback' => [
                'sql' => 'ROLLBACK',
                'expected' => false,
            ],
            'rollback to savepoint' => [
                'sql' => 'ROLLBACK TO SAVEPOINT x',
                'expected' => false,
            ],
            'start transaction' => [
                'sql' => 'START TRANSACTION',
                'expected' => false,
            ],
            'begin' => [
                'sql' => 'begin',
                'expected' => false,
            ],
            'commit' => [
                'sql' => 'COMMIT',
                'expected' => false,
            ],
            'commit after newline and tab' => [
                'sql' => "\n\tCOMMIT",
                'expected' => false,
            ],
            'set transaction' => [
                'sql' => 'SET TRANSACTION ISOLATION LEVEL SERIALIZABLE',
                'expected' => false,
            ],
        ];
    }

    #[DataProvider('provideIsCounted')]
    public function testIsCounted(string $sql, bool $expected): void
    {
        $this->assertSame($expected, ProbeDatabase::isCounted($sql));
    }

    public function testRequestSelectsAreRecordedWithCaller(): void
    {
        $response = $this->get('probe-database-test/twoselects');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('1,2', $response->getBody());
        $line = $this->requestLine();
        $this->assertIsInt($line['queryCount']);
        $this->assertGreaterThanOrEqual(2, $line['queryCount']);
        $this->assertSame(count($line['queries']), $line['queryCount']);
        $first = $this->queryBySql($line, 'SELECT 1 AS probe_first');
        $second = $this->queryBySql($line, 'SELECT ? AS probe_second');
        $this->assertNotNull($first);
        $this->assertNotNull($second);
        foreach ([$first, $second] as $query) {
            $this->assertMatchesRegularExpression(self::CALLER_PATTERN, $query['caller']);
            $this->assertIsFloat($query['ms']);
            $this->assertGreaterThanOrEqual(0, $query['ms']);
        }
        $this->assertLessThan(array_search($second, $line['queries'], true), array_search($first, $line['queries'], true));
    }

    public function testTransactionStatementsAreNotRecorded(): void
    {
        $response = $this->get('probe-database-test/transaction');
        $this->assertSame(200, $response->getStatusCode());
        $this->assertSame('3', $response->getBody());
        $line = $this->requestLine();
        $third = $this->queryBySql($line, 'SELECT 3 AS probe_third');
        $this->assertNotNull($third);
        $this->assertMatchesRegularExpression(self::CALLER_PATTERN, $third['caller']);
        foreach ($line['queries'] as $query) {
            $this->assertDoesNotMatchRegularExpression(
                '/^\s*(SAVEPOINT|RELEASE\s+SAVEPOINT|ROLLBACK|START\s+TRANSACTION|BEGIN|COMMIT|SET\s+TRANSACTION)\b/i',
                $query['sql']
            );
        }
        $this->assertSame(count($line['queries']), $line['queryCount']);
    }
}
