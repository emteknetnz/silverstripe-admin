<?php

namespace SilverStripe\Admin\Tests\Api\RecordResolverTest;

use SilverStripe\Dev\TestOnly;

class ResolverExcludedRecord extends ResolverRecord implements TestOnly
{
    private static string $table_name = 'ResolverExcludedRecord';
}
