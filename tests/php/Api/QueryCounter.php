<?php

namespace SilverStripe\Admin\Tests\Api;

use SilverStripe\ORM\Connect\MySQLiConnector;
use SilverStripe\ORM\DB;

/**
 * Counts queries made between start() and stop(), on the connection the test's transaction already uses.
 */
class QueryCounter extends MySQLiConnector
{
    private const TRANSACTION_PATTERN = '/^\s*(START TRANSACTION|BEGIN|COMMIT|ROLLBACK|SAVEPOINT|RELEASE SAVEPOINT)/i';

    private int $count = 0;

    /** @var string[] */
    private array $writes = [];

    private ?MySQLiConnector $original = null;

    public function start(): void
    {
        $this->original = DB::get_conn()->getConnector();
        // A new connection cannot see the rows the test's transaction has not committed, so share the old one
        $this->dbConn = $this->original->dbConn;
        $this->databaseName = $this->original->databaseName;
        $this->count = 0;
        $this->writes = [];
        DB::get_conn()->setConnector($this);
    }

    public function stop(): void
    {
        if ($this->original) {
            DB::get_conn()->setConnector($this->original);
            $this->original = null;
        }
    }

    public function getCount(): int
    {
        return $this->count;
    }

    /** @return string[] */
    public function getWrites(): array
    {
        return $this->writes;
    }

    protected function beforeQuery($sql)
    {
        if (!preg_match(self::TRANSACTION_PATTERN, $sql)) {
            $this->count++;
            if ($this->isQueryWrite($sql)) {
                $this->writes[] = $sql;
            }
        }
        parent::beforeQuery($sql);
    }

    public function __destruct()
    {
        // The shared connection belongs to the original connector
        $this->dbConn = null;
    }
}
