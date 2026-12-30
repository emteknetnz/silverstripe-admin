<?php

namespace SilverStripe\Admin\Tests\Api\LiveTableGuardScopeTest;

use SilverStripe\Dev\TestOnly;

class ScopeChildRecord extends ScopeRecord implements TestOnly
{
    private static string $table_name = 'LiveTableGuardScopeTest_Child';

    private static array $db = [
        'Note' => 'Varchar',
    ];
}
