<?php

namespace SilverStripe\Admin\Tests\Checks;

use PHPUnit\Framework\AssertionFailedError;
use SilverStripe\ORM\DB;

/**
 * For a test case that extends ApiTestCase
 */
trait ConformanceCheck
{
    use PermissionMatrix;

    /**
     * Sends every route as every role, each write inside a transaction that is rolled back.
     * Returns one line "<METHOD> <template> <role>: <text>" for each response that fails its schema.
     *
     * @return string[]
     */
    protected function conformanceFailures(array $routes, array $roles, array $samples): array
    {
        // Create each role's member outside any rolled-back cell, so a later cell can still log in as it
        foreach ($roles as $role) {
            $this->actAs($role);
        }
        $failures = [];
        foreach ($routes as $route) {
            $url = ltrim($this->fillTemplate($route['template'], array_merge($samples, $route['samples'] ?? [])), '/');
            $writes = !in_array($route['method'], ['GET', 'HEAD'], true);
            foreach ($roles as $role) {
                $this->actAs($role);
                if ($writes) {
                    DB::get_conn()->transactionStart();
                }
                try {
                    $this->apiRequest($route['method'], $url, $route['schema'], $route['body'], writesLive: $route['writesLive']);
                } catch (AssertionFailedError $e) {
                    $failures[] = $route['method'] . ' ' . $route['template'] . ' ' . $role . ': ' . $this->flattenConformanceMessage($e->getMessage());
                } finally {
                    if ($writes) {
                        DB::get_conn()->transactionRollback();
                    }
                }
            }
        }
        return $failures;
    }

    private function flattenConformanceMessage(string $message): string
    {
        $message = preg_replace('/^Data does not match contract schema "([^"]+)":\n/', '$1: ', $message);
        return trim(preg_replace('/\s*\n\s*/', '; ', $message));
    }
}
