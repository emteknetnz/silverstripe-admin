<?php

namespace SilverStripe\Admin\Tests\Checks;

use SilverStripe\ORM\DB;

trait PermissionMatrix
{
    /**
     * Sends every route as every role and returns the sorted lines "<METHOD> <template> <role> <status>"
     */
    protected function permissionMatrix(array $routes, array $roles, int $id): array
    {
        // Create each role's member outside any rolled-back cell, so a later cell can still log in as it
        foreach ($roles as $role) {
            $this->actAs($role);
        }
        $lines = [];
        foreach ($routes as $route) {
            $url = ltrim(str_replace('{id}', (string) $id, $route['template']), '/');
            $writes = !in_array($route['method'], ['GET', 'HEAD'], true);
            foreach ($roles as $role) {
                $this->actAs($role);
                if ($writes) {
                    DB::get_conn()->transactionStart();
                }
                try {
                    $response = $this->apiRequest(
                        $route['method'],
                        $url,
                        $route['schema'],
                        $route['body'],
                        writesLive: $route['writesLive']
                    );
                } finally {
                    if ($writes) {
                        DB::get_conn()->transactionRollback();
                    }
                }
                $lines[] = $route['method'] . ' ' . $route['template'] . ' ' . $role . ' ' . $response->getStatusCode();
            }
        }
        sort($lines);
        return $lines;
    }

    protected function writePermissionMatrix(array $lines): void
    {
        $path = getenv('SS_JIG_MATRIX_OUT');
        if ($path === false || $path === '') {
            return;
        }
        file_put_contents($path, implode("\n", $lines) . "\n");
    }
}
