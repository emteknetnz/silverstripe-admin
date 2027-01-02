<?php

namespace SilverStripe\Admin\Tests\Checks;

use LogicException;
use SilverStripe\Admin\Api\Operations\OperationDefinition;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\ModuleRouteRegistry;
use SilverStripe\Admin\Api\Forms\RecordlessFormHandler;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DataObject;
use SilverStripe\View\Embed\Embeddable;
use stdClass;

/**
 * The routes of the real API, built from the registries
 */
class ApiRoutes
{
    use Configurable;

    /**
     * The permission codes of each role the tests act as. An app merges its own codes into a role in config.
     */
    private static array $role_permissions = [
        'administrator' => ['ADMIN'],
        'editor' => [
            'CMS_ACCESS_CMSMain',
            'CMS_ACCESS_AssetAdmin',
            'CMS_ACCESS_ReportAdmin',
            'SITETREE_REORGANISE',
            'EDIT_SITECONFIG',
        ],
        'viewer' => [
            'CMS_ACCESS_CMSMain',
            'CMS_ACCESS_AssetAdmin',
            'CMS_ACCESS_ReportAdmin',
        ],
        'no-permissions' => [],
    ];

    /**
     * The body of a create or an update, by resource address. An app adds its resources in config.
     */
    private static array $write_bodies = [
        'framework/members' => ['FirstName' => 'Conformance', 'Email' => 'conformance-new@example.com'],
        'framework/groups' => ['Title' => 'Conformance'],
        'framework/permission-roles' => ['Title' => 'Conformance'],
        'siteconfig/site-config' => ['Tagline' => 'Conformance'],
        'cms/pages' => ['Title' => 'Conformance'],
        'assets/files' => ['Title' => 'Conformance'],
    ];

    /**
     * The body of a create, by resource address, where it differs from the body of an update
     */
    private static array $create_bodies = [
        'cms/pages' => ['ClassName' => 'Page', 'Title' => 'Conformance'],
        'assets/files' => ['ClassName' => 'SilverStripe\\Assets\\Folder', 'Name' => 'Conformance'],
    ];

    /**
     * The record that the permission matrix and the conformance test create for each resource, by resource address: the
     * class and its fields. The ID comes from "{id}@<address>" in jig/route-samples.json
     */
    private static array $sample_records = [
        'framework/members' => ['class' => 'SilverStripe\\Security\\Member', 'fields' => ['Email' => 'sample@example.com', 'FirstName' => 'Sample']],
        'framework/groups' => ['class' => 'SilverStripe\\Security\\Group', 'fields' => ['Title' => 'Sample']],
        'framework/permission-roles' => ['class' => 'SilverStripe\\Security\\PermissionRole', 'fields' => ['Title' => 'Sample']],
        'cms/pages' => ['class' => 'SilverStripe\\CMS\\Model\\SiteTree', 'fields' => ['Title' => 'Sample']],
        'assets/files' => ['class' => 'SilverStripe\\Assets\\Folder', 'fields' => ['Name' => 'sample']],
    ];

    /**
     * The resources whose draft writes change a live table by design: a folder has no publish step, so its write is
     * copied to the live stage
     */
    private const LIVE_WRITING_RESOURCES = ['assets/files'];

    /**
     * The schema of the answer and the body of each operation, by operation name
     */
    private const OPERATIONS = [
        'change-password' => ['schema' => 'record', 'body' => ['current' => 'Conformance1!', 'new' => 'Conformance2!']],
        'set-password' => ['schema' => 'record', 'body' => ['new' => 'Conformance2!']],
        'unlock' => ['schema' => 'record', 'body' => null],
        'password-strength' => ['schema' => 'password-strength', 'body' => ['password' => 'Conformance2!']],
        'suggest-url-segment' => ['schema' => 'url-segment', 'body' => ['Title' => 'Conformance', 'ParentID' => 0]],
        'publish' => ['schema' => 'record', 'body' => null],
        'unpublish' => ['schema' => 'record', 'body' => null],
        'archive' => ['schema' => 'removed-record', 'body' => null],
        'duplicate' => ['schema' => 'record', 'body' => null],
        'move' => ['schema' => 'record', 'body' => ['ParentID' => 0]],
        'rollback' => ['schema' => 'record', 'body' => ['version' => 6]],
        // The ID is the sample of {id}@assets/files
        'delete-question' => ['schema' => 'delete-question', 'body' => ['ids' => [1]]],
    ];

    /**
     * The keys that a batch route sends beside "ids", by operation name, so the administrator's cell passes the
     * operation's validation. A rollback names version 1, which the sample page has in the matrix data.
     */
    private const BATCH_BODIES = [
        'move' => ['ParentID' => 0],
        'rollback' => ['version' => 1],
    ];

    /**
     * The schema of the answer of each sub-resource list, by sub-resource name
     */
    private const SUB_RESOURCE_SCHEMAS = [
        'anchors' => 'anchor-list',
        'versions' => 'version-list',
        'usage' => 'usage-list',
    ];

    /**
     * The schema of the answer of each sub-resource item, by sub-resource name
     */
    private const SUB_RESOURCE_ITEM_SCHEMAS = [
        'versions' => 'form-schema',
    ];

    /**
     * The schema of the answer of each sub-resource upload, by sub-resource name
     */
    private const SUB_RESOURCE_UPLOAD_SCHEMAS = [
        'content' => 'file-content',
    ];

    /**
     * The routes of each resource handler, by address: the method, the rest of the path, the schema and the body
     */
    private const RESOURCE_HANDLER_ROUTES = [
        'versioned/archive' => [
            ['GET', '', 'archive-list', null, true],
            ['POST', ':restore', 'archive-restore', ['resource' => 'cms/pages', 'id' => 12], false],
        ],
        // The list needs filter[MemberID], so a request without it answers 400 in the checks
        'session-manager/login-sessions' => [
            ['GET', '', 'login-session-list', null, false],
            ['DELETE', '/{id}', 'error', null, false],
        ],
        // The export answers a file, so its schema is the one of its errors
        'reports/reports' => [
            ['GET', '', 'plain-list', null, true],
            ['GET', '/{id}', 'report-detail', null, false],
            ['GET', '/{id}/rows', 'report-rows', null, true],
            ['POST', '/{id}:export', 'error', null, false],
        ],
    ];

    /**
     * The relations that a served form offers, by resource address and segment: the variant whose form offers the
     * relation (null for the default form), the body of a create of a child, the ID of a child record for the join
     * routes (null where the shared samples already name one) and the ID of an item of the batch
     */
    private const RELATIONS = [
        'framework/groups' => [
            'members' => ['variant' => null, 'body' => ['FirstName' => 'Conformance', 'Email' => 'conformance-relation@example.com'], 'child' => null, 'item' => 5],
            'roles' => ['variant' => null, 'body' => ['Title' => 'Conformance'], 'child' => 1, 'item' => 1],
        ],
        'cms/pages' => [
            'viewer-groups' => ['variant' => 'settings', 'body' => ['Title' => 'Conformance'], 'child' => 5, 'item' => 5],
            'editor-groups' => ['variant' => 'settings', 'body' => ['Title' => 'Conformance'], 'child' => 5, 'item' => 5],
            'viewer-members' => ['variant' => 'settings', 'body' => ['FirstName' => 'Conformance', 'Email' => 'conformance-relation@example.com'], 'child' => 4, 'item' => 4],
            'editor-members' => ['variant' => 'settings', 'body' => ['FirstName' => 'Conformance', 'Email' => 'conformance-relation@example.com'], 'child' => 4, 'item' => 4],
        ],
        'assets/files' => [
            'viewer-groups' => ['variant' => 'file-editor', 'body' => ['Title' => 'Conformance'], 'child' => 5, 'item' => 5],
            'editor-groups' => ['variant' => 'file-editor', 'body' => ['Title' => 'Conformance'], 'child' => 5, 'item' => 5],
            'viewer-members' => ['variant' => 'file-editor', 'body' => ['FirstName' => 'Conformance', 'Email' => 'conformance-relation@example.com'], 'child' => 4, 'item' => 4],
            'editor-members' => ['variant' => 'file-editor', 'body' => ['FirstName' => 'Conformance', 'Email' => 'conformance-relation@example.com'], 'child' => 4, 'item' => 4],
        ],
    ];

    /**
     * The variant forms of a record, by resource address: the variant, and the body of an update through its form
     */
    private const VARIANTS = [
        'cms/pages' => ['variant' => 'settings', 'body' => ['ShowInMenus' => true]],
        'assets/files' => ['variant' => 'file-editor', 'body' => ['Name' => 'Conformance']],
    ];

    /**
     * The query of a request for the form of a new record, by resource address: an entry with several creatable
     * classes needs the class
     */
    private const NEW_SCHEMA_QUERIES = [
        'cms/pages' => 'context[class]=Page',
        'assets/files' => 'context[class]=SilverStripe%5CAssets%5CFolder',
        'app/product-variants' => 'context[class]=App%5CModels%5CProductVariant',
    ];

    /**
     * A body that each record-less form accepts, by API name
     */
    private const RECORDLESS_FORM_BODIES = [
        'editor-external-link' => ['Link' => 'https://example.com'],
        'editor-email-link' => ['Link' => 'someone@example.com'],
        'editor-phone-link' => ['Link' => '+64 21 123'],
        'editor-internal-link' => ['PageID' => 1, 'Description' => 'Conformance'],
        'editor-anchor-link' => ['PageID' => 1, 'Description' => 'Conformance'],
        'editor-file-link' => ['Description' => 'Conformance'],
        'editor-image' => ['AltText' => 'Conformance'],
        'editor-embed-url' => ['Url' => 'https://embed.example.com/video'],
        'editor-embed' => ['CaptionText' => 'Conformance'],
    ];

    /**
     * The query of each record-less form whose context is not a file, by API name
     */
    private const RECORDLESS_FORM_QUERIES = [
        'editor-embed' => 'context[url]=https%3A%2F%2Fembed.example.com%2Fvideo',
    ];

    /**
     * The sample of the file that each record-less form of a file is asked for, by API name
     */
    private const RECORDLESS_FORM_SAMPLES = [
        'editor-file-link' => '{file}@assets/files',
        'editor-image' => '{image}@assets/files',
    ];

    /**
     * The files that those forms are asked for, by sample key. The sample of the resource is a folder
     */
    private const FILE_SAMPLES = [
        '{file}@assets/files' => ['class' => 'SilverStripe\\Assets\\File', 'fields' => ['Name' => 'sample-document.txt']],
        '{image}@assets/files' => ['class' => 'SilverStripe\\Assets\\Image', 'fields' => ['Name' => 'sample-image.png']],
    ];

    public static function routes(): array
    {
        $routes = [
            ApiRoutes::createRoute('GET', '/admin/api', 'api-root'),
            ApiRoutes::createRoute('GET', '/admin/api/admin/menu', 'menu'),
            ApiRoutes::createRoute('GET', '/admin/api/framework/sudo-mode', 'sudo-mode'),
            ApiRoutes::createRoute('POST', '/admin/api/framework/sudo-mode', 'sudo-mode', ['password' => 'Conformance1!']),
            ApiRoutes::createRoute('GET', '/admin/api/framework/tokens', 'api-token-list'),
            ApiRoutes::createRoute('POST', '/admin/api/framework/tokens', 'api-token', ['name' => 'Conformance']),
            ApiRoutes::createRoute('DELETE', '/admin/api/framework/tokens/{id}', 'api-token'),
        ];
        foreach (array_keys(RecordlessFormHandler::singleton()->getFactories()) as $name) {
            $body = ApiRoutes::RECORDLESS_FORM_BODIES[$name] ?? throw new LogicException("Record-less form $name has no body in ApiRoutes::RECORDLESS_FORM_BODIES");
            $sample = ApiRoutes::RECORDLESS_FORM_SAMPLES[$name] ?? null;
            $query = $sample === null
                ? ApiRoutes::RECORDLESS_FORM_QUERIES[$name] ?? null
                : 'context[fileID]=' . (ApiRoutes::readSamples()[$sample] ?? throw new LogicException("Record-less form $name has no sample ID"));
            array_push(
                $routes,
                ApiRoutes::createRoute('GET', "/admin/api/admin/forms/$name/schema", 'form-schema', query: $query),
                ApiRoutes::createRoute('POST', "/admin/api/admin/forms/$name:validate", 'form-values', $body, query: $query)
            );
        }
        foreach (ResourceRegistry::singleton()->getServedClasses() as $address => $entry) {
            $base = "/admin/api/$address";
            $body = ApiRoutes::config()->get('write_bodies')[$address] ?? throw new LogicException("Served resource $address has no write body");
            $createBody = ApiRoutes::config()->get('create_bodies')[$address] ?? $body;
            $isLive = in_array($address, ApiRoutes::LIVE_WRITING_RESOURCES, true);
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
                ApiRoutes::createRoute('POST', $base, 'record', $createBody, false, $isLive),
                ApiRoutes::createRoute('GET', "$base/{id}", 'record'),
                ApiRoutes::createRoute('PATCH', "$base/{id}", 'record', $body, false, $isLive),
                ApiRoutes::createRoute('DELETE', "$base/{id}", 'record', null, false, $isLive),
                ApiRoutes::createRoute('GET', "$base/{id}/schema", 'form-schema'),
                ApiRoutes::createRoute('GET', "$base/new/schema", 'form-schema', query: ApiRoutes::NEW_SCHEMA_QUERIES[$address] ?? null),
                // The export answers a file, so its schema is the one of its errors
                ApiRoutes::createRoute('POST', "$base:export", 'error')
            );
            if ($entry->isHierarchy()) {
                array_push(
                    $routes,
                    ApiRoutes::createRoute('GET', "$base/types", 'type-list'),
                    ApiRoutes::createRoute('GET', "$base/{id}/types", 'type-list'),
                    ApiRoutes::createRoute('GET', "$base/{id}/children", 'paged-list', null, true),
                    ApiRoutes::createRoute('POST', "$base/{id}/children", 'record', $createBody, false, $isLive)
                );
            }
            array_push($routes, ...ApiRoutes::createSubResourceRoutes($entry, $base));
            array_push($routes, ...ApiRoutes::createOperationRoutes($entry, $base));
            array_push($routes, ...ApiRoutes::createBatchRoutes($address, $entry, $base, $isLive));
            if (isset(ApiRoutes::VARIANTS[$address])) {
                $variant = ApiRoutes::VARIANTS[$address];
                $suffix = '?variant=' . $variant['variant'];
                array_push(
                    $routes,
                    ApiRoutes::createRoute('GET', "$base/{id}$suffix", 'record'),
                    ApiRoutes::createRoute('PATCH', "$base/{id}$suffix", 'record', $variant['body'], false, $isLive),
                    ApiRoutes::createRoute('GET', "$base/{id}/schema$suffix", 'form-schema')
                );
            }
            foreach (ApiRoutes::RELATIONS[$address] ?? [] as $segment => $relation) {
                $suffix = $relation['variant'] === null ? '' : '?variant=' . $relation['variant'];
                $samples = $relation['child'] === null ? null : ApiRoutes::createChildSamples($address, $relation['child']);
                array_push(
                    $routes,
                    ApiRoutes::createRoute('GET', "$base/{id}/$segment$suffix", 'paged-list', null, true),
                    ApiRoutes::createRoute('POST', "$base/{id}/$segment$suffix", 'record', $relation['body'], false, $isLive),
                    ApiRoutes::createRoute('GET', "$base/{id}/$segment/types$suffix", 'type-list'),
                    ApiRoutes::createRoute('PATCH', "$base/{id}/$segment$suffix", 'relation-batch-result', ['items' => [['ID' => $relation['item']]]], false, $isLive),
                    ApiRoutes::createRoute('PUT', "$base/{id}/$segment/{child}$suffix", 'record', null, false, $isLive, $samples),
                    ApiRoutes::createRoute('DELETE', "$base/{id}/$segment/{child}$suffix", 'record', null, false, $isLive, $samples)
                );
            }
        }
        foreach (ModuleRouteRegistry::singleton()->getResourceHandlers() as $address => $class) {
            foreach (ApiRoutes::RESOURCE_HANDLER_ROUTES[$address] ?? throw new LogicException("Resource handler $address has no entry in ApiRoutes::RESOURCE_HANDLER_ROUTES") as [$method, $rest, $schema, $body, $isList]) {
                $routes[] = ApiRoutes::createRoute($method, "/admin/api/$address$rest", $schema, $body, $isList);
            }
        }
        return $routes;
    }

    private static function createSubResourceRoutes(ServedClass $entry, string $base): array
    {
        $routes = [];
        foreach (ModuleRouteRegistry::singleton()->getSubResources() as $name => $handlers) {
            $record = $entry->getClassName()::singleton();
            if (isset($handlers['list']) && Injector::inst()->get($handlers['list'])->appliesTo($record)) {
                $schema = ApiRoutes::SUB_RESOURCE_SCHEMAS[$name] ?? throw new LogicException("Sub-resource $name has no entry in ApiRoutes::SUB_RESOURCE_SCHEMAS");
                $routes[] = ApiRoutes::createRoute('GET', "$base/{id}/$name", $schema, null, $name === 'versions');
            }
            if (isset($handlers['item']) && Injector::inst()->get($handlers['item'])->appliesTo($record)) {
                $schema = ApiRoutes::SUB_RESOURCE_ITEM_SCHEMAS[$name] ?? throw new LogicException("Sub-resource $name has no entry in ApiRoutes::SUB_RESOURCE_ITEM_SCHEMAS");
                $routes[] = ApiRoutes::createRoute('GET', "$base/{id}/$name/{child}", $schema);
            }
            if (isset($handlers['upload']) && Injector::inst()->get($handlers['upload'])->appliesTo($record)) {
                $schema = ApiRoutes::SUB_RESOURCE_UPLOAD_SCHEMAS[$name] ?? throw new LogicException("Sub-resource $name has no entry in ApiRoutes::SUB_RESOURCE_UPLOAD_SCHEMAS");
                $routes[] = ApiRoutes::createRoute('POST', "$base/{id}/$name", $schema, 'Conformance', headers: [
                    'Content-Type' => 'application/octet-stream',
                    'Content-Disposition' => 'attachment; filename="conformance.txt"',
                ]);
            }
        }
        return $routes;
    }

    private static function createOperationRoutes(ServedClass $entry, string $base): array
    {
        $routes = [];
        foreach ([false, true] as $isCollection) {
            foreach (OperationRegistry::singleton()->findForResource($entry->getClassName(), $isCollection) as $definition) {
                $routes[] = ApiRoutes::createOperationRoute($definition, $isCollection ? "$base:" : "$base/{id}:");
            }
        }
        return $routes;
    }

    /**
     * The batch template of each record operation, and the list batch, each on the sample record of the resource
     */
    private static function createBatchRoutes(string $address, ServedClass $entry, string $base, bool $isLive): array
    {
        $id = (int) (ApiRoutes::readSamples()["{id}@$address"] ?? throw new LogicException("Served resource $address has no sample ID"));
        $routes = [];
        foreach (OperationRegistry::singleton()->findForResource($entry->getClassName(), false) as $definition) {
            if (!$definition->isBatchable()) {
                continue;
            }
            $routes[] = ApiRoutes::createRoute('POST', "$base:" . $definition->getName(), 'batch-operation-result', ['ids' => [$id]] + (ApiRoutes::BATCH_BODIES[$definition->getName()] ?? []), false, $definition->isWritingLive());
        }
        $routes[] = ApiRoutes::createRoute('PATCH', $base, 'list-batch-result', ['items' => [['ID' => $id]]], false, $isLive);
        return $routes;
    }

    /**
     * The unwritten sample record of each configured resource, by sample key. The caller sets each ID and writes it.
     *
     * @return array<string, DataObject>
     */
    public static function createSampleRecords(): array
    {
        // The routes also need this stub for the embed, and every run of the routes calls this method first
        Injector::inst()->load([Embeddable::class => ['class' => ApiRoutesEmbed::class]]);
        $records = [];
        foreach (ApiRoutes::config()->get('sample_records') as $address => $sample) {
            $records["{id}@$address"] = $sample['class']::create($sample['fields']);
        }
        $ids = ApiRoutes::readSamples();
        foreach (array_intersect_key(ApiRoutes::FILE_SAMPLES, $ids) as $key => $sample) {
            $records[$key] = $sample['class']::create($sample['fields']);
        }
        return $records;
    }

    /**
     * @return array<string, string> The record ID of each sample key
     */
    private static function readSamples(): array
    {
        return json_decode(file_get_contents(__DIR__ . '/../../../../../../jig/route-samples.json'), true, flags: JSON_THROW_ON_ERROR);
    }

    private static function createOperationRoute(OperationDefinition $definition, string $prefix): array
    {
        $operation = ApiRoutes::OPERATIONS[$definition->getName()]
            ?? throw new LogicException("Operation {$definition->getName()} has no entry in ApiRoutes::OPERATIONS");
        return ApiRoutes::createRoute(
            'POST',
            $prefix . $definition->getName(),
            $operation['schema'],
            $operation['body'] ?? ($definition->needsBody() ? new stdClass() : null),
            false,
            $definition->isWritingLive()
        );
    }

    /**
     * The samples of a route's {child}, under the plain key and under the key of the resource, which the template
     * reads first
     */
    private static function createChildSamples(string $address, int $id): array
    {
        return ['{child}' => (string) $id, "{child}@$address" => (string) $id];
    }

    private static function createRoute(
        string $method,
        string $template,
        string $schema,
        array|object|string|null $body = null,
        bool $isList = false,
        bool $writesLive = false,
        ?array $samples = null,
        ?string $query = null,
        ?array $headers = null
    ): array {
        $route = [
            'method' => $method,
            'template' => $template,
            'list' => $isList,
            'writesLive' => $writesLive,
            'schema' => $schema,
            'body' => $body,
        ];
        if ($samples !== null) {
            $route['samples'] = $samples;
        }
        if ($query !== null) {
            $route['query'] = $query;
        }
        // A route with headers sends its body as it is, such as the bytes of an upload
        if ($headers !== null) {
            $route['headers'] = $headers;
        }
        return $route;
    }
}
