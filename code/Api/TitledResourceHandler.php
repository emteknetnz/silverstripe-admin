<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

/**
 * A ResourceHandler that a menu section lists in its resources. A served class is titled by its singular name, and a
 * handler has no class, so it gives its own title.
 */
interface TitledResourceHandler extends ResourceHandler
{
    public function getResourceTitle(): string;
}
