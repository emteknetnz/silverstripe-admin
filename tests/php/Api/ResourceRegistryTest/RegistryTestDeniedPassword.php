<?php

namespace SilverStripe\Admin\Tests\Api\ResourceRegistryTest;

use SilverStripe\Dev\TestOnly;
use SilverStripe\Security\MemberPassword;

class RegistryTestDeniedPassword extends MemberPassword implements TestOnly
{
    private static string $table_name = 'RegistryTestDeniedPassword';
}
