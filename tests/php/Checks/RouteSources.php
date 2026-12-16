<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\Core\Config\Configurable;

class RouteSources
{
    use Configurable;

    /**
     * Classes with a static routes() method, each returning a list of route descriptions
     */
    private static array $sources = [
        JigCheckRoutes::class,
        ApiRoutes::class,
    ];

    public static function all(): array
    {
        $routes = [];
        foreach (RouteSources::config()->get('sources') as $source) {
            $routes = array_merge($routes, $source::routes());
        }
        return $routes;
    }
}
