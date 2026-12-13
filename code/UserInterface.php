<?php

namespace SilverStripe\Admin;

use SilverStripe\Core\Config\Configurable;

/**
 * Config home for the admin user interface files that modules add to the shell page.
 */
class UserInterface
{
    use Configurable;

    /**
     * Module key to the files of that module that are not attached to a PHP class, as `css` (one stylesheet)
     * and `imports` (specifier to resource) in module resource syntax.
     *
     * @var array<string, array{css?: string, imports?: array<string, string>}>
     */
    private static array $modules = [];
}
