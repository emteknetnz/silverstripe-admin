<?php

namespace SilverStripe\Admin\Dev;

use SilverStripe\Control\Director;

/**
 * Dev-only switch for the jig's sabotage suite: a break runs only when SS_JIG_SABOTAGE, a comma list, names it.
 * It reads getenv() because a test's putenv() must win over an empty value the parent put in $_SERVER.
 */
class Sabotage
{
    public static function isOn(string $name): bool
    {
        if (!Director::isDev()) {
            return false;
        }
        $names = array_map('trim', explode(',', (string) getenv('SS_JIG_SABOTAGE')));
        return in_array($name, $names, true);
    }
}
