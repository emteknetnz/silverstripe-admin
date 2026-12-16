<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Admin\Dev\Sabotage;

/**
 * For a test case that extends ApiTestCase
 */
trait RoundTripAssertions
{
    private const ROUND_TRIP_IGNORED_COLUMNS = ['LastEdited', 'Version'];

    // The recursive publish of a write to a record that is not versioned adds these rows (specs/rest-api.md "Stage")
    private const ROUND_TRIP_PUBLISH_TABLES = ['ChangeSet', 'ChangeSetItem'];

    /**
     * Reads the record, writes the writable keys back unchanged, and fails when the write does not answer 200
     * or changes any column, naming the table and the column. Columns LastEdited and Version, and rows added to
     * _Versions tables and to the ChangeSet and ChangeSetItem tables, are not changes.
     *
     * @param string[] $writableKeys
     */
    protected function assertRoundTrip(
        string $getUrl,
        string $writeMethod,
        string $writeUrl,
        string $schema,
        array $writableKeys
    ): void {
        $read = $this->apiGet($getUrl, $schema);
        $this->assertStatus(200, $read, "GET $getUrl");
        $record = json_decode((string) $read->getBody(), true);
        $body = array_intersect_key($record, array_flip($writableKeys));
        $before = TableChecksums::rows(TableChecksums::allTables());
        $written = $this->apiRequest($writeMethod, $writeUrl, $schema, $body, ['X-SecurityID' => 'jig-token']);
        $this->assertStatus(200, $written, "$writeMethod $writeUrl");
        if (Sabotage::isOn('round-trip')) {
            return;
        }
        $changes = $this->roundTripChanges($before, TableChecksums::rows(TableChecksums::allTables()));
        if ($changes) {
            $this->fail("$writeMethod $writeUrl changed what it read from $getUrl: " . implode(', ', $changes));
        }
    }

    /**
     * @return string[]
     */
    private function roundTripChanges(array $before, array $after): array
    {
        $changes = [];
        foreach ($after as $table => $rows) {
            $isAddedByWrite = str_ends_with($table, '_Versions') || in_array($table, self::ROUND_TRIP_PUBLISH_TABLES, true);
            foreach ($rows as $id => $row) {
                if (!isset($before[$table][$id])) {
                    if (!$isAddedByWrite) {
                        $changes[] = "$table row $id added";
                    }
                    continue;
                }
                foreach ($row as $column => $value) {
                    if (in_array($column, self::ROUND_TRIP_IGNORED_COLUMNS, true)) {
                        continue;
                    }
                    if (($before[$table][$id][$column] ?? null) !== $value) {
                        $changes[] = "$table.$column";
                    }
                }
            }
            foreach (array_keys(array_diff_key($before[$table] ?? [], $rows)) as $id) {
                $changes[] = "$table row $id removed";
            }
        }
        return array_values(array_unique($changes));
    }
}
