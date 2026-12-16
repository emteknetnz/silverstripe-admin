<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Core\Extension;
use SilverStripe\Dev\TestOnly;

/**
 * Makes a write to a group change a column that the write does not carry, so the round trip check has a change to find
 */
class RoundTripMutation extends Extension implements TestOnly
{
    public static bool $isOn = false;

    protected function onBeforeWrite(): void
    {
        if (RoundTripMutation::$isOn) {
            $this->getOwner()->HtmlEditorConfig = 'mutated-' . bin2hex(random_bytes(4));
        }
    }
}
