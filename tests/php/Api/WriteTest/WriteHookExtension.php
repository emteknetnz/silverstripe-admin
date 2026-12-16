<?php

namespace SilverStripe\Admin\Tests\Api\WriteTest;

use RuntimeException;
use SilverStripe\Core\Extension;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DB;

class WriteHookExtension extends Extension
{
    /**
     * @var array<int, array{class: string, id: int, storedTitle: ?string, keys: string[]}>
     */
    public static array $calls = [];

    public function onAfterWriteInTransaction(DataObject $record, array $keys): void
    {
        $table = DataObject::getSchema()->tableName($record::class);
        $stored = DB::prepared_query("SELECT \"Title\" FROM \"$table\" WHERE \"ID\" = ?", [$record->ID])->value();
        WriteHookExtension::$calls[] = [
            'class' => $record::class,
            'id' => (int) $record->ID,
            'storedTitle' => $stored,
            'keys' => $keys,
        ];
        WriteNote::create(['Title' => 'Hook row'])->write();
        if ($record->Title === 'Hook throws') {
            throw new RuntimeException('Hook boom');
        }
    }
}
