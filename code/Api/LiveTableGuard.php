<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use RuntimeException;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DB;

/**
 * Fails a draft write or delete that changes a live table of the record.
 */
class LiveTableGuard
{
    use Injectable;

    /**
     * Maps each table to the crc32 of the JSON of its rows ordered by ID
     *
     * @param string[] $tables
     * @param string[] $ignoreColumns Columns left out of each row before the checksum
     * @return array<string, int>
     */
    public static function checksum(array $tables, array $ignoreColumns = []): array
    {
        $ignore = array_flip($ignoreColumns);
        $checksums = [];
        foreach ($tables as $table) {
            $rows = [];
            foreach (DB::query('SELECT * FROM "' . str_replace('"', '""', $table) . '" ORDER BY "ID"') as $row) {
                $rows[] = array_diff_key($row, $ignore);
            }
            $checksums[$table] = crc32(json_encode($rows));
        }
        return $checksums;
    }

    /**
     * @return array<string, int> The checksum of each live table of the record, to give to checkUnchanged()
     */
    public function snapshot(DataObject $record): array
    {
        return LiveTableGuard::checksum($this->findLiveTables($record));
    }

    /**
     * @param array<string, int> $before From snapshot()
     * @throws RuntimeException When a live table changed. The controller logs it and answers a generic 500.
     */
    public function checkUnchanged(DataObject $record, array $before): void
    {
        $changed = array_keys(array_diff_assoc(LiveTableGuard::checksum(array_keys($before)), $before));
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        if ($changed && !Sabotage::isOn('live-guard-off')) {
            throw new RuntimeException("A draft write of {$record->ClassName} changed the live table $changed[0]");
        }
    }

    /**
     * The live tables of the record, which its extensions may change through updateApiLiveTables(). A record whose model
     * writes its own live stage by design, such as a folder, takes its tables out of the check there.
     *
     * @return string[]
     */
    private function findLiveTables(DataObject $record): array
    {
        $schema = DataObject::getSchema();
        $existing = DB::table_list();
        $tables = [];
        foreach (ClassInfo::ancestry($record, true) as $class) {
            if (!$schema->classHasTable($class)) {
                continue;
            }
            $live = $existing[strtolower($schema->tableName($class) . '_Live')] ?? null;
            if ($live !== null) {
                $tables[] = $live;
            }
        }
        $record->extend('updateApiLiveTables', $tables);
        return $tables;
    }
}
