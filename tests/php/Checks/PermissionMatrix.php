<?php

namespace SilverStripe\Admin\Tests\Checks;

use Exception;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DB;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;

trait PermissionMatrix
{
    /**
     * Replaces each placeholder of the template with its sample, and throws when one is left.
     * A sample keyed "<placeholder>@<module>/<resource>" applies to the templates of that resource, before the plain one.
     * Keep in step with fillTemplate() in jig/lib/curl-pass.mjs.
     */
    protected function fillTemplate(string $template, array $samples): string
    {
        $resource = preg_match('#^/admin/api/([^/]+)/([^/:]+)#', $template, $matches) ? "$matches[1]/$matches[2]" : null;
        $filled = $template;
        foreach ([true, false] as $isPerResource) {
            foreach ($samples as $key => $value) {
                [$placeholder, $owner] = array_pad(explode('@', (string) $key, 2), 2, null);
                if (($owner !== null) === $isPerResource && (!$isPerResource || $owner === $resource)) {
                    $filled = str_replace($placeholder, (string) $value, $filled);
                }
            }
        }
        if (preg_match('/[{<]/', $filled)) {
            throw new Exception("Template $template has a placeholder with no sample");
        }
        return $filled;
    }

    /**
     * The URL of a route: its template filled with the shared samples under the route's own, and the route's query
     */
    protected function routeUrl(array $route, array $samples): string
    {
        $url = ltrim($this->fillTemplate($route['template'], array_merge($samples, $route['samples'] ?? [])), '/');
        if (isset($route['query'])) {
            $url .= (str_contains($url, '?') ? '&' : '?') . $route['query'];
        }
        return $url;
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
            $url = $this->routeUrl($route, $samples);
            $writes = !in_array($route['method'], ['GET', 'HEAD'], true);
            foreach ($roles as $role) {
                $this->actAs($role);
                $this->session()->set(SecurityToken::get_default_name(), 'jig-token');
                Injector::inst()->get(SudoModeServiceInterface::class)->activate($this->session());
                if ($writes) {
                    DB::get_conn()->transactionStart();
                }
                try {
                    $response = $this->apiRequest(
                        $route['method'],
                        $url,
                        $route['schema'],
                        $route['body'],
                        ['X-SecurityID' => 'jig-token'],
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
