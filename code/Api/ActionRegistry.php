<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injectable;

/**
 * Reads the actions list. An entry has name, classes, can (the can*() method run on the record) and handler.
 */
class ActionRegistry
{
    use Injectable;
    use Configurable;

    private static array $actions = [];

    /**
     * @return array[] Every entry of that name, whichever classes it covers
     */
    public function findByName(string $name): array
    {
        return array_values(array_filter(static::config()->get('actions'), fn (array $action) => $action['name'] === $name));
    }
}
