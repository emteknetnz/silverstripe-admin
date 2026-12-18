<?php

namespace SilverStripe\Admin\Tests\Checks;

use ReflectionClass;
use SilverStripe\Admin\Api\ResourceRegistry;

/**
 * Tells the routes of a served resource whose class is not defined under vendor/ from the rest
 */
trait AppResourceRoutes
{
    /**
     * The file of the served class that the template's resource names, or null when it names none
     */
    private static function servedClassFile(string $template): ?string
    {
        if (!preg_match('#^/admin/api/([^/]+)/([^/:]+)#', $template, $matches)) {
            return null;
        }
        $served = ResourceRegistry::singleton()->getServedClasses();
        $address = $matches[1] . '/' . $matches[2];
        if (!isset($served[$address])) {
            return null;
        }
        return (new ReflectionClass($served[$address]->getClassName()))->getFileName();
    }

    private static function isAppRoute(string $template): bool
    {
        $file = self::servedClassFile($template);
        return $file !== null && !str_contains($file, '/vendor/');
    }
}
