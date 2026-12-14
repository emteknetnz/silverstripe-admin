<?php

namespace SilverStripe\Admin\Dev\Probe;

use SilverStripe\ORM\Connect\MySQLDatabase;

/**
 * Dev-only database connection that reports each query to the probe log.
 */
class ProbeDatabase extends MySQLDatabase
{
    private const UNCOUNTED_PATTERN = '/^\s*(SAVEPOINT|RELEASE\s+SAVEPOINT|ROLLBACK|START\s+TRANSACTION|BEGIN|COMMIT|SET\s+TRANSACTION)\b/i';

    public static function isCounted(string $sql): bool
    {
        return !preg_match(ProbeDatabase::UNCOUNTED_PATTERN, $sql);
    }

    protected function benchmarkQuery($sql, $callback, $parameters = [])
    {
        $start = microtime(true);
        $result = parent::benchmarkQuery($sql, $callback, $parameters);
        if (ProbeDatabase::isCounted($sql)) {
            Probe::query(
                $sql,
                (microtime(true) - $start) * 1000,
                Probe::firstProjectFrame(debug_backtrace(DEBUG_BACKTRACE_IGNORE_ARGS)) ?? ''
            );
        }
        return $result;
    }
}
