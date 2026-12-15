<?php

namespace SilverStripe\Admin\Tests\Checks;

use Exception;
use SilverStripe\ORM\DB;

trait PermissionMatrix
{
    /**
     * Replaces each placeholder of the template with its sample, and throws when one is left
     */
    protected function fillTemplate(string $template, array $samples): string
    {
        $filled = str_replace(array_keys($samples), array_map('strval', array_values($samples)), $template);
        if (preg_match('/[{<]/', $filled)) {
            throw new Exception("Template $template has a placeholder with no sample");
        }
        return $filled;
    }

    /**
     * Sends every route as every role and returns the sorted lines "<METHOD> <template> <role> <status>",
     * with " rows=<count>" after the status on a list route. A route's own 'samples' override the shared ones.
     */
    protected function permissionMatrix(array $routes, array $roles, array $samples): array
    {
        // Create each role's member outside any rolled-back cell, so a later cell can still log in as it
        foreach ($roles as $role) {
            $this->actAs($role);
        }
        $lines = [];
        foreach ($routes as $route) {
            $url = ltrim($this->fillTemplate($route['template'], array_merge($samples, $route['samples'] ?? [])), '/');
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
                $line = $route['method'] . ' ' . $route['template'] . ' ' . $role . ' ' . $response->getStatusCode();
                if ($route['list'] ?? false) {
                    $items = json_decode((string) $response->getBody(), true)['items'] ?? null;
                    $line .= ' rows=' . (is_array($items) ? count($items) : 0);
                }
                $lines[] = $line;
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
