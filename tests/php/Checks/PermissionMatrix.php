<?php

namespace SilverStripe\Admin\Tests\Checks;

use Exception;
use SilverStripe\Admin\Api\Relations\RelationResolver;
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
                // The "queries" object of the file is for the curl pass; a route here carries its own 'query'
                if (is_array($value)) {
                    continue;
                }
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
     * with " ids=<IDs>" after the status on a list route: the raw ID of each item as a string, sorted, joined with commas (the key is ID, or id, name or version
     * where the list has no ID), and " errors=<codes>" on a 200 answer of a batch route:
     * the sorted, unique codes of its failed items, nothing when none failed. A route's own 'samples' override the
     * shared ones.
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
                    // Inside the cell's transaction, so the rollback unlinks it, and not as the cell's user
                    $this->linkRelationChild($route, $url);
                }
                try {
                    $response = $this->apiRequest(
                        $route['method'],
                        $url,
                        $route['schema'],
                        $route['body'],
                        ($route['headers'] ?? []) + ['X-SecurityID' => 'jig-token'],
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
                    $ids = array_map(fn (array $item) => (string) ($item['ID'] ?? $item['id'] ?? $item['name'] ?? $item['version'] ?? throw new Exception('A list item has no ID')), is_array($items) ? $items : []);
                    sort($ids);
                    $line .= ' ids=' . implode(',', $ids);
                }
                $isBatch = in_array($route['schema'], ['list-batch-result', 'batch-operation-result'], true);
                if ($isBatch && $response->getStatusCode() === 200) {
                    $errors = json_decode((string) $response->getBody(), true)['errors'] ?? [];
                    $codes = array_values(array_unique(array_column($errors, 'code')));
                    sort($codes);
                    $line .= $codes ? ' errors=' . implode(',', $codes) : '';
                }
                $lines[] = $line;
            }
        }
        sort($lines);
        return $lines;
    }

    /**
     * Links the child that a relation DELETE or batch PATCH names to the parent, so the cell of a user who may write
     * the relation succeeds. The URL is already filled.
     */
    private function linkRelationChild(array $route, string $url): void
    {
        $isDelete = $route['method'] === 'DELETE' && str_contains($route['template'], '/{child}');
        $isPatch = $route['method'] === 'PATCH' && ($route['schema'] ?? '') === 'relation-batch-result';
        $isRelationUrl = preg_match('#^admin/api/([^/]+/[^/]+)/(\d+)/([a-z-]+)(?:/(\d+))?#', $url, $matches);
        if (!($isDelete || $isPatch) || !$isRelationUrl) {
            return;
        }
        [, $address, $parentID, $segment] = $matches;
        $childID = $isDelete ? ($matches[4] ?? '') : (string) ($route['body']['items'][0]['ID'] ?? '');
        $class = ApiRoutes::config()->get('sample_records')[$address]['class'] ?? null;
        $parent = $class ? $class::get()->byID($parentID) : null;
        $relation = $parent ? RelationResolver::singleton()->findBySegment($parent, $segment) : null;
        if ($relation && $childID !== '' && !$parent->{$relation[0]}()->byID($childID)) {
            $parent->{$relation[0]}()->add($childID);
        }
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
