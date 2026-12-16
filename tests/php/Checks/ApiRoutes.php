<?php

namespace SilverStripe\Admin\Tests\Checks;

use LogicException;
use SilverStripe\Admin\Api\ActionDefinition;
use SilverStripe\Admin\Api\ActionRegistry;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Api\ServedClass;
use stdClass;

/**
 * The routes of the real API, built from the registries
 */
class ApiRoutes
{
    /**
     * The body of a create or an update, by resource address
     */
    private const WRITE_BODIES = [
        'framework/members' => ['FirstName' => 'Conformance', 'Email' => 'conformance-new@example.com'],
        'framework/groups' => ['Title' => 'Conformance'],
        'framework/permission-roles' => ['Title' => 'Conformance'],
        'siteconfig/site-config' => ['Tagline' => 'Conformance'],
    ];

    /**
     * The schema of the answer and the body of each action, by action name
     */
    private const ACTIONS = [
        'change-password' => ['schema' => 'record', 'body' => ['current' => 'Conformance1!', 'new' => 'Conformance2!']],
        'set-password' => ['schema' => 'record', 'body' => ['new' => 'Conformance2!']],
        'unlock' => ['schema' => 'record', 'body' => null],
        'password-strength' => ['schema' => 'password-strength', 'body' => ['password' => 'Conformance2!']],
    ];

    public static function routes(): array
    {
        $routes = [
            ApiRoutes::createRoute('GET', '/admin/api', 'api-root'),
            ApiRoutes::createRoute('GET', '/admin/api/admin/menu', 'menu'),
            ApiRoutes::createRoute('GET', '/admin/api/framework/sudo-mode', 'sudo-mode'),
            ApiRoutes::createRoute('POST', '/admin/api/framework/sudo-mode', 'sudo-mode', ['password' => 'Conformance1!']),
        ];
        foreach (ResourceRegistry::singleton()->getServedClasses() as $address => $entry) {
            $base = "/admin/api/$address";
            $body = ApiRoutes::WRITE_BODIES[$address] ?? throw new LogicException("Served resource $address has no write body");
            if ($entry->isSingleton()) {
                array_push(
                    $routes,
                    ApiRoutes::createRoute('GET', $base, 'record'),
                    ApiRoutes::createRoute('PATCH', $base, 'record', $body),
                    ApiRoutes::createRoute('GET', "$base/schema", 'form-schema')
                );
                continue;
            }
            array_push(
                $routes,
                ApiRoutes::createRoute('GET', $base, 'paged-list', null, true),
                ApiRoutes::createRoute('POST', $base, 'record', $body),
                ApiRoutes::createRoute('GET', "$base/{id}", 'record'),
                ApiRoutes::createRoute('PATCH', "$base/{id}", 'record', $body),
                ApiRoutes::createRoute('DELETE', "$base/{id}", 'record'),
                ApiRoutes::createRoute('GET', "$base/{id}/schema", 'form-schema'),
                ApiRoutes::createRoute('GET', "$base/new/schema", 'form-schema')
            );
            array_push($routes, ...ApiRoutes::createActionRoutes($entry, $base));
        }
        return $routes;
    }

    private static function createActionRoutes(ServedClass $entry, string $base): array
    {
        $routes = [];
        foreach ([false, true] as $isCollection) {
            foreach (ActionRegistry::singleton()->findForResource($entry->getClassName(), $isCollection) as $definition) {
                $routes[] = ApiRoutes::createActionRoute($definition, $isCollection ? "$base:" : "$base/{id}:");
            }
        }
        return $routes;
    }

    private static function createActionRoute(ActionDefinition $definition, string $prefix): array
    {
        $action = ApiRoutes::ACTIONS[$definition->getName()]
            ?? throw new LogicException("Action {$definition->getName()} has no entry in ApiRoutes::ACTIONS");
        return ApiRoutes::createRoute(
            'POST',
            $prefix . $definition->getName(),
            $action['schema'],
            $action['body'] ?? ($definition->needsBody() ? new stdClass() : null),
            false,
            $definition->isWritingLive()
        );
    }

    private static function createRoute(
        string $method,
        string $template,
        string $schema,
        array|object|null $body = null,
        bool $isList = false,
        bool $writesLive = false
    ): array {
        return [
            'method' => $method,
            'template' => $template,
            'list' => $isList,
            'writesLive' => $writesLive,
            'schema' => $schema,
            'body' => $body,
        ];
    }
}
