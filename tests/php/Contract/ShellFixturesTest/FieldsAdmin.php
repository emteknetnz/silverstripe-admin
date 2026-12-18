<?php

namespace SilverStripe\Admin\Tests\Contract\ShellFixturesTest;

use SilverStripe\Admin\ModelAdmin;
use SilverStripe\Dev\TestOnly;

class FieldsAdmin extends ModelAdmin implements TestOnly
{
    private static string $url_segment = 'fields-test';

    private static string $menu_title = 'Fields test';

    private static array $managed_models = [
        FieldsRecord::class,
        FieldsLayoutRecord::class,
    ];
}
