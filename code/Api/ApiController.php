<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\AdminController;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Control\HTTPResponse_Exception;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Manifest\VersionProvider;
use SilverStripe\Forms\HTMLEditor\HTMLEditorConfig;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Security;
use SilverStripe\Security\SecurityToken;
use stdClass;

/**
 * The JSON API at /admin/api. Access is per record, so no section permission code is required here.
 */
class ApiController extends AdminController
{
    private static ?string $url_segment = 'api';

    private static int $url_priority = 60;

    private static string|array|false $required_permission_codes = false;

    /**
     * Longest and most specific route first, because HTTPRequest::match() accepts a longer URL for a shorter pattern.
     */
    private static array $url_handlers = [
        'GET /' => 'getRoot',
        'GET admin/menu' => 'getMenu',
        'GET admin/forms/$Name!/schema' => 'getFormSchema',
        'POST admin/forms/$Name!' => 'validateForm',
        'GET $Module!/$Resource!/new/schema' => 'getNewSchema',
        'GET $Module!/$Resource!/$ID!/schema' => 'getSchema',
        'GET $Module!/$Resource!/$ID!/children' => 'getChildren',
        'GET $Module!/$Resource!/$ID!/$SubResource!/$Item!' => 'getSubResourceItem',
        'GET $Module!/$Resource!/$ID!/$SubResource!' => 'getSubResourceList',
        'GET $Module!/$Resource!/schema' => 'getSchema',
        'GET $Module!/$Resource!/$ID!' => 'getRecord',
        'PATCH $Module!/$Resource!/$ID!' => 'updateRecord',
        'PATCH $Module!/$Resource!' => 'updateRecord',
        'POST $Module!/$Resource!/$ID!' => 'runAction',
        'POST $Module!/$Resource!' => 'createRecord',
        'GET $Module!/$Resource!' => 'listRecords',
    ];

    /**
     * Record sub-resources that modules register. An entry has a name and a list and/or item handler class.
     *
     * @see SubResourceListHandler
     * @see SubResourceItemHandler
     */
    private static array $sub_resources = [];

    /**
     * Resources that are not served classes. An entry has a module, a name and a handler class.
     *
     * @see ResourceHandler
     */
    private static array $resource_handlers = [];

    private static array $allowed_actions = [
        'getRoot' => true,
        'getMenu' => true,
        'getFormSchema' => true,
        'validateForm' => true,
        'getSchema' => true,
        'getRecord' => true,
        'updateRecord' => true,
        'createRecord' => true,
        'getNewSchema' => true,
        'getChildren' => true,
        'getSubResourceList' => true,
        'getSubResourceItem' => true,
        'callResourceHandler' => true,
        'runAction' => true,
        'listRecords' => true,
    ];

    private string $resourceRest = '';

    public function Link($action = null)
    {
        return Controller::join_links(Director::baseURL(), AdminRootController::get_admin_route(), 'api', $action);
    }

    public function handleRequest(HTTPRequest $request): HTTPResponse
    {
        try {
            return parent::handleRequest($request);
        } catch (HTTPResponse_Exception $e) {
            // An exception from init() skips afterHandleRequest(), which would pop this controller
            if (Controller::curr() === $this) {
                $this->popCurrent();
            }
            return $e->getResponse();
        }
    }

    public function onInitPermissionFailure(): void
    {
        throw new ApiException(401, 'unauthenticated', 'You must be logged in to use the admin API.');
    }

    protected function init()
    {
        parent::init();
        // The editor config decides which component HTMLEditorField names in the schema
        HTMLEditorConfig::set_active_identifier(Security::getCurrentUser()->getHtmlEditorConfigForCMS());
    }

    /**
     * Only this class's own url_handlers exist. The inherited rules ('$Action//$ID/$OtherID' on Controller,
     * '$Action' on RequestHandler) would reach any public method by name.
     */
    protected function findAction($request)
    {
        $segments = explode('/', $request->remaining());
        if (count($segments) >= 2 && ModuleRouteRegistry::singleton()->findResourceHandler($segments[0], $segments[1])) {
            $request->match('$Module!/$Resource!', true);
            $this->resourceRest = $request->remaining();
            if ($this->resourceRest !== '') {
                $request->shift(substr_count($this->resourceRest, '/') + 1);
            }
            return ['rule' => 'resource_handlers', 'action' => 'callResourceHandler'];
        }
        foreach (static::config()->get('url_handlers', Config::UNINHERITED) as $rule => $action) {
            if ($request->match($rule, true)) {
                return ['rule' => $rule, 'action' => $action];
            }
        }
        throw RecordResolver::singleton()->createNotFound();
    }

    protected function handleAction($request, $action)
    {
        if (!$request->allParsed()) {
            throw RecordResolver::singleton()->createNotFound();
        }
        if (!$request->isGET()) {
            $this->assertValidCsrfToken($request);
        }
        return parent::handleAction($request, $action);
    }

    private function assertValidCsrfToken(HTTPRequest $request): void
    {
        if (!Security::getCurrentUser()) {
            throw new ApiException(401, 'unauthenticated', 'You must be logged in to use the admin API.');
        }
        if (!$this->createSecurityToken()->check((string) $request->getHeader('X-SecurityID'))) {
            throw new ApiException(403, 'invalid_csrf_token', 'The security token is missing or invalid.');
        }
    }

    public function getRoot(): HTTPResponse
    {
        $member = Security::getCurrentUser();
        $modules = [];
        foreach (ResourceRegistry::singleton()->getServedClasses() as $entry) {
            if (!$entry->isContextOnly() && $entry->canViewCollection($member)) {
                $modules[$entry->getModule()]['resources'][$entry->getResourceName()] = [
                    'link' => $entry->getLink(),
                    'can' => ['view' => true, 'create' => $entry->getClassName()::singleton()->canCreate($member)],
                ];
            }
        }
        return $this->jsonSuccess(200, [
            'securityID' => $this->createSecurityToken()->getValue(),
            'version' => VersionProvider::singleton()->getModuleVersion('silverstripe/admin'),
            'modules' => $modules ?: new stdClass(),
        ]);
    }

    public function getMenu(): HTTPResponse
    {
        return $this->jsonSuccess(200, ['items' => MenuBuilder::singleton()->build(Security::getCurrentUser())]);
    }

    public function getFormSchema(HTTPRequest $request): HTTPResponse
    {
        $body = RecordlessFormHandler::singleton()->createSchema($request, (string) $request->latestParam('Name'), $this);
        return $this->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
    }

    /**
     * The URL segment is <name>:validate. Nothing is stored.
     */
    public function validateForm(HTTPRequest $request): HTTPResponse
    {
        [$name, $action] = array_pad(explode(':', (string) $request->latestParam('Name'), 2), 2, '');
        if ($action !== 'validate') {
            throw RecordResolver::singleton()->createNotFound();
        }
        $body = RecordlessFormHandler::singleton()->validate($request, $name, $this->parseJsonBody($request), $this);
        return $this->jsonSuccess(200, $body);
    }

    public function getRecord(HTTPRequest $request): HTTPResponse
    {
        $context = $this->resolveContext($request);
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        return $this->jsonSuccess(200, RecordRepresenter::singleton()->represent($context, $form));
    }

    public function updateRecord(HTTPRequest $request): HTTPResponse
    {
        $context = $this->resolveContext($request);
        if (!$context->canEdit()) {
            throw new ApiException(403, 'forbidden', 'You cannot edit this record.');
        }
        $data = $this->parseJsonBody($request);
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        RecordWriter::singleton()->write($context, $form, $data);
        return $this->createRecordResponse($context);
    }

    /**
     * The class comes from ClassName in the body, which is not a writable key.
     */
    public function createRecord(HTTPRequest $request): HTTPResponse
    {
        $data = $this->parseJsonBody($request);
        $context = RecordResolver::singleton()->resolveNew(
            $request,
            $request->latestParam('Module'),
            $request->latestParam('Resource'),
            $data['ClassName'] ?? null
        );
        unset($data['ClassName']);
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        RecordWriter::singleton()->write($context, $form, $data);
        $entry = $context->getEntry();
        return $this->createRecordResponse($context)
            ->setStatusCode(201)
            ->addHeader('Location', $entry->getRecordLink($context->getRecord()));
    }

    public function getNewSchema(HTTPRequest $request): HTTPResponse
    {
        $query = $request->getVar('context');
        $context = RecordResolver::singleton()->resolveNew(
            $request,
            $request->latestParam('Module'),
            $request->latestParam('Resource'),
            is_array($query) ? ($query['class'] ?? null) : null
        );
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        $parts = (string) $request->getHeader('X-Formschema-Request');
        $schemaID = $context->getEntry()->getLink('new');
        return $this->jsonSuccess(200, ServedSchemaFactory::singleton()->createSchema($form, $parts, $schemaID));
    }

    public function listRecords(HTTPRequest $request): HTTPResponse
    {
        $singleton = ResourceRegistry::singleton()->findByAddress($request->latestParam('Module'), $request->latestParam('Resource'));
        if ($singleton && $singleton->isSingleton() && $request->getVar('context') === null) {
            return $this->getRecord($request);
        }
        $entry = RecordResolver::singleton()->resolveCollection(
            $request,
            $request->latestParam('Module'),
            $request->latestParam('Resource')
        );
        if ($request->getVar('context') !== null) {
            $body = OptionsResolver::singleton()->listCandidates($request, $entry, $this);
        } else {
            $body = RecordLister::singleton()->list($request, $entry, Security::getCurrentUser());
        }
        return $this->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
    }

    public function getChildren(HTTPRequest $request): HTTPResponse
    {
        $context = $this->resolveContext($request);
        $entry = $context->getEntry();
        if (!$entry->isHierarchy()) {
            throw RecordResolver::singleton()->createNotFound();
        }
        $base = DataObject::get($entry->getClassName())->filter($entry->getGroupField(), $context->getRecord()->ID);
        $body = RecordLister::singleton()->list($request, $entry, $context->getMember(), $base);
        return $this->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
    }

    public function getSubResourceList(HTTPRequest $request): HTTPResponse
    {
        $context = $this->resolveContext($request);
        $handler = $this->findSubResourceHandler($request, $context, 'list');
        return $this->jsonSuccess(200, $handler->listSubResource($request, $context, $this))->addHeader('Cache-Control', 'private');
    }

    public function getSubResourceItem(HTTPRequest $request): HTTPResponse
    {
        $context = $this->resolveContext($request);
        $handler = $this->findSubResourceHandler($request, $context, 'item');
        $body = $handler->readSubResource($request, $context, (string) $request->latestParam('Item'), $this);
        return $this->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
    }

    public function callResourceHandler(HTTPRequest $request): HTTPResponse
    {
        $class = ModuleRouteRegistry::singleton()->findResourceHandler($request->latestParam('Module'), $request->latestParam('Resource'));
        return Injector::inst()->get($class)->handleApiRequest($request, $this->resourceRest, $this);
    }

    /**
     * The URL segment is <id>:<action>, because a colon is plain text to url_handlers.
     */
    public function runAction(HTTPRequest $request): HTTPResponse
    {
        [$id, $name] = array_pad(explode(':', (string) $request->latestParam('ID'), 2), 2, '');
        $context = RecordResolver::singleton()->resolveRecord(
            $request,
            $request->latestParam('Module'),
            $request->latestParam('Resource'),
            $id
        );
        if ($name === '') {
            throw RecordResolver::singleton()->createNotFound();
        }
        $entry = ActionRunner::singleton()->assertAllowed($context, $name);
        ActionRunner::singleton()->run($context, $entry, $this->parseJsonBody($request, true));
        return $this->createRecordResponse($context);
    }

    /**
     * Reloads so the answer shows what was stored.
     */
    private function createRecordResponse(ApiContext $context): HTTPResponse
    {
        $fresh = DataObject::get($context->getEntry()->getClassName())->byID($context->getRecord()->ID);
        $context = ApiContext::create(
            $context->getMember(),
            $context->getEntry(),
            $fresh,
            $context->getVariant(),
            false
        );
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        return $this->jsonSuccess(200, RecordRepresenter::singleton()->represent($context, $form));
    }

    public function getSchema(HTTPRequest $request): HTTPResponse
    {
        $context = $this->resolveContext($request);
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        $schemaID = $context->getEntry()->getRecordLink($context->getRecord());
        $parts = (string) $request->getHeader('X-Formschema-Request');
        return $this->jsonSuccess(200, ServedSchemaFactory::singleton()->createSchema($form, $parts, $schemaID));
    }

    public function jsonSuccess(int $statusCode, ?array $data = null): HTTPResponse
    {
        return parent::jsonSuccess($statusCode, $data);
    }

    public function parseJsonBody(HTTPRequest $request, bool $isEmptyAllowed = false): array
    {
        if ($isEmptyAllowed && trim($request->getBody()) === '') {
            return [];
        }
        if (!str_starts_with(strtolower((string) $request->getHeader('Content-Type')), 'application/json')) {
            throw new ApiException(415, 'unsupported_media_type', 'The body must be JSON.');
        }
        $body = $request->getBody();
        // Only an object is accepted, and assoc decoding cannot tell {} from []
        if (!(json_decode($body) instanceof stdClass)) {
            throw new ApiException(400, 'invalid_json', 'The body must be a JSON object.');
        }
        return json_decode($body, true);
    }

    private function createSecurityToken(): SecurityToken
    {
        // FunctionalTest swaps SecurityToken::inst() for a null token, so the API owns its instance
        return SecurityToken::create();
    }

    private function findSubResourceHandler(HTTPRequest $request, ApiContext $context, string $role): SubResourceListHandler|SubResourceItemHandler
    {
        $class = ModuleRouteRegistry::singleton()->getSubResources()[(string) $request->latestParam('SubResource')][$role] ?? null;
        $handler = $class ? Injector::inst()->get($class) : null;
        if (!$handler || !$handler->appliesTo($context->getRecord())) {
            throw RecordResolver::singleton()->createNotFound();
        }
        return $handler;
    }

    private function resolveContext(HTTPRequest $request): ApiContext
    {
        return RecordResolver::singleton()->resolveRecord(
            $request,
            $request->latestParam('Module'),
            $request->latestParam('Resource'),
            (string) $request->latestParam('ID')
        );
    }
}
