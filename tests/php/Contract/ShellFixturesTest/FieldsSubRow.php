<?php

namespace SilverStripe\Admin\Tests\Contract\ShellFixturesTest;

/**
 * @property int $Quantity
 */
class FieldsSubRow extends FieldsRow
{
    private static string $table_name = 'ShellFixturesTest_FieldsSubRow';

    private static array $db = [
        'Quantity' => 'Int',
    ];
}
