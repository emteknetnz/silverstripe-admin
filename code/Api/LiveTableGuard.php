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
     * The record's own row and the number of rows of each live table of the record
     *
     * @return array{id: int|string|null, tables: array<string, array{row: ?array<string, mixed>, count: int}>} To give
     * to checkUnchanged()
     */
    public function snapshot(DataObject $record): array
    {
        // Kept here, because delete() clears the ID of the record
        $id = $record->isInDB() ? $record->ID : null;
        $tables = [];
        foreach ($this->findLiveTables($record) as $table) {
            $tables[$table] = $this->readState($table, $id);
        }
        return ['id' => $id, 'tables' => $tables];
    }

    /**
     * @param array{id: int|string|null, tables: array<string, array{row: ?array<string, mixed>, count: int}>} $before
     * From snapshot()
     * @throws RuntimeException When a live table changed. The controller logs it and answers a generic 500.
     */
    public function checkUnchanged(DataObject $record, array $before): void
    {
        foreach ($before['tables'] as $table => $state) {
            // Strict, because == reads the strings "10" and "1e1" as equal
            $isChanged = $this->readState($table, $before['id']) !== $state;
            // Jig sabotage switch, removed before the pull requests (see Sabotage)
            if ($isChanged && !Sabotage::isOn('live-guard-off')) {
                throw new RuntimeException("A draft write of {$record->ClassName} changed the live table $table");
            }
        }
    }

    /**
     * @param int|string|null $id Null for a record that is not saved yet, which has no row of its own
     * @return array{row: ?array<string, mixed>, count: int}
     */
    private function readState(string $table, int|string|null $id): array
    {
        $quoted = '"' . str_replace('"', '""', $table) . '"';
        return [
            'row' => $id === null ? null : DB::prepared_query("SELECT * FROM $quoted WHERE \"ID\" = ?", [$id])->record(),
            'count' => (int) DB::query("SELECT COUNT(*) FROM $quoted")->value(),
        ];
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
