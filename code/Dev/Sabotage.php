<?php

namespace SilverStripe\Admin\Dev;

use SilverStripe\Control\Director;

/**
 * Dev-only switch for the jig's sabotage suite: a break runs only when SS_JIG_SABOTAGE, a comma list, names it.
 * It reads getenv() because a test's putenv() must win over an empty value the parent put in $_SERVER.
 *
 * The switches, this class and the sabotage suite go before the pull requests (plan/level19.md, "Pull requests"),
 * so each call in product code has the comment "// Jig sabotage switch, removed before the pull requests (see Sabotage)"
 * on the line above it.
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
