<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\ORM\DB;

class TableChecksums
{
    /**
     * Maps each table to the crc32 of the JSON of its rows ordered by ID
     *
     * @param string[] $tables
     * @param string[] $ignoreColumns Columns left out of each row before the checksum
     * @return array<string, int>
     */
    public static function of(array $tables, array $ignoreColumns = []): array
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
     * Maps each table to its rows, keyed by ID and ordered by it
     *
     * @param string[] $tables
     * @return array<string, array<int|string, array<string, mixed>>>
     */
    public static function rows(array $tables): array
    {
        $result = [];
        foreach ($tables as $table) {
            $result[$table] = [];
            foreach (DB::query('SELECT * FROM "' . str_replace('"', '""', $table) . '" ORDER BY "ID"') as $row) {
                $result[$table][$row['ID']] = $row;
            }
        }
        return $result;
    }

    /**
     * @return string[]
     */
    public static function liveTables(): array
    {
        return array_values(array_filter(
            TableChecksums::allTables(),
            static fn (string $table): bool => str_ends_with($table, '_Live')
        ));
    }

    /**
     * @return string[]
     */
    public static function allTables(): array
    {
        return array_values(DB::table_list());
    }
}
