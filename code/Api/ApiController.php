<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use Psr\Log\LoggerInterface;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Control\HTTPResponse_Exception;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\ORM\ManyManyThroughList;
use SilverStripe\Security\Authenticator;
use SilverStripe\Security\Security;
use SilverStripe\Security\SecurityToken;
use SilverStripe\Security\SudoMode\SudoModeServiceInterface;
use stdClass;
use Throwable;

/**
 * The JSON API at /admin/api. Access is per record, so no section permission code is required here.
 */
class ApiController extends Controller
{
    /**
     * Only this class's own url_handlers exist, longest and most specific route first, because
     * HTTPRequest::match() accepts a longer URL for a shorter pattern.
     */
    private static array $url_handlers = [
        'GET /' => 'getRoot',
        'GET admin/menu' => 'getMenu',
        'GET admin/forms/$Name!/schema' => 'getFormSchema',
        'POST admin/forms/$Name!' => 'validateForm',
        'GET framework/sudo-mode' => 'getSudoMode',
        'POST framework/sudo-mode' => 'activateSudoMode',
        'GET framework/tokens' => 'listTokens',
        'POST framework/tokens' => 'createToken',
        'DELETE framework/tokens/$ID!' => 'deleteToken',
        'GET $Module!/$Resource!/new/schema' => 'getNewSchema',
        'GET $Module!/$Resource!/$ID!/schema' => 'getSchema',
        'GET $Module!/$Resource!/schema' => 'getSchema',
        'GET $Module!/$Resource!/types' => 'listHierarchyTypes',
        'GET $Module!/$Resource!/$ID!/types' => 'listHierarchyTypes',
        'GET $Module!/$Resource!/$ID!/children' => 'listChildren',
        'GET $Module!/$Resource!/$ID!/$Relation!/types' => 'listChildTypes',
        'GET $Module!/$Resource!/$ID!/$Relation!/$Child!' => 'readSubResource',
        'GET $Module!/$Resource!/$ID!/$Relation!' => 'listRelation',
        'PUT $Module!/$Resource!/$ID!/$Relation!/$Child!' => 'linkChild',
        'PATCH $Module!/$Resource!/$ID!/$Relation!/$Child!' => 'updateJoin',
        'DELETE $Module!/$Resource!/$ID!/$Relation!/$Child!' => 'unlinkChild',
        'GET $Module!/$Resource!/$ID!' => 'getRecord',
        'GET $Module!/$Resource!' => 'listRecords',
        'PATCH $Module!/$Resource!/$ID!/$Relation!' => 'batchRelation',
        'PATCH $Module!/$Resource!/$ID!' => 'updateRecord',
        'PATCH $Module!/$Resource!' => 'patchResource',
        'POST $Module!/$Resource!/$ID!/children' => 'createHierarchyChild',
        'POST $Module!/$Resource!/$ID!/$Relation!' => 'createChild',
        'POST $Module!/$Resource!/$ID!' => 'runRecordAction',
        'POST $Module!/$Resource!' => 'createRecord',
        'DELETE $Module!/$Resource!/$ID!' => 'deleteRecord',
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

    /**
     * Set to true to make a route that checks If-Match answer 428 when the request has none.
     */
    private static bool $require_if_match = false;

    private static array $allowed_actions = [
        'callResourceHandler' => true,
        'getRoot' => true,
        'getMenu' => true,
        'getFormSchema' => true,
        'validateForm' => true,
        'getSudoMode' => true,
        'activateSudoMode' => true,
        'listTokens' => true,
        'createToken' => true,
        'deleteToken' => true,
        'getRecord' => true,
        'listRecords' => true,
        'getSchema' => true,
        'getNewSchema' => true,
        'patchResource' => true,
        'updateRecord' => true,
        'createRecord' => true,
        'runRecordAction' => true,
        'deleteRecord' => true,
        'listRelation' => true,
        'readSubResource' => true,
        'listChildTypes' => true,
        'listHierarchyTypes' => true,
        'listChildren' => true,
        'createHierarchyChild' => true,
        'createChild' => true,
        'batchRelation' => true,
        'linkChild' => true,
        'updateJoin' => true,
        'unlinkChild' => true,
    ];

    private string $resourceRest = '';

    private bool $isBearerRequest = false;

    public function handleRequest(HTTPRequest $request): HTTPResponse
    {
        try {
            $handle = function () use ($request): HTTPResponse {
                $this->isBearerRequest = false;
                $previousUser = Security::getCurrentUser();
                try {
                    $this->authenticate($request);
                    if (!$this->isBearerRequest && !Sabotage::isOn('no-csrf') && !in_array($request->httpMethod(), ['GET', 'HEAD'], true)) {
                        $this->assertValidCsrfToken($request);
                    }
                    return parent::handleRequest($request);
                } finally {
                    if ($this->isBearerRequest) {
                        Security::setCurrentUser($previousUser);
                    }
                }
            };
            // An extension replaces $handle with a callable that wraps it, to run the request inside some state
            $this->extend('updateRequestHandling', $request, $handle);
            return $handle();
        } catch (HTTPResponse_Exception $e) {
            // An exception from before the action skips afterHandleRequest(), which would pop this controller
            $this->popIfCurrent();
            return $e->getResponse();
        } catch (Throwable $e) {
            $this->popIfCurrent();
            Injector::inst()->get(LoggerInterface::class)->error($e->getMessage(), ['exception' => $e]);
            return (new ApiException(
                500,
                'server_error',
                _t(__CLASS__ . '.SERVER_ERROR', 'Something went wrong on the server.')
            ))->getResponse();
        }
    }

    /**
     * Only this class's own url_handlers exist. The inherited rules ('$Action//$ID/$OtherID' on Controller,
     * '$Action' on RequestHandler) would reach any public method by name.
     */
    protected function findAction($request)
    {
        $segments = explode('/', $request->remaining());
        if (count($segments) >= 2 && ModuleRouteRegistry::singleton()->findResourceHandler($segments[0], explode(':', $segments[1], 2)[0])) {
            $request->match('$Module!/$Resource!', true);
            $this->resourceRest = $request->remaining();
            if ($this->resourceRest !== '') {
                $request->shift(substr_count($this->resourceRest, '/') + 1);
            }
            // <name>:<action> reaches the handler as ':<action>', so it differs from the item <name>/<action>
            $colon = strpos($segments[1], ':');
            if ($colon !== false) {
                $this->resourceRest = substr($segments[1], $colon) . ($this->resourceRest === '' ? '' : '/' . $this->resourceRest);
            }
            return ['rule' => 'resource_handlers', 'action' => 'callResourceHandler'];
        }
        foreach (static::config()->get('url_handlers', Config::UNINHERITED) as $rule => $action) {
            if ($request->match($rule, true)) {
                return ['rule' => $rule, 'action' => $action];
            }
        }
        throw $this->createNotFound();
    }

    protected function handleAction($request, $action)
    {
        if (!$request->allParsed()) {
            throw $this->createNotFound();
        }
        return parent::handleAction($request, $action);
    }

    public function callResourceHandler(HTTPRequest $request): HTTPResponse
    {
        $class = ModuleRouteRegistry::singleton()->findResourceHandler(
            $request->latestParam('Module'),
            explode(':', (string) $request->latestParam('Resource'), 2)[0]
        );
        return Injector::inst()->get($class)->handleApiRequest($request, $this->resourceRest, $this);
    }

    public function getRoot(): HTTPResponse
    {
        return $this->createJsonResponse(200, ApiRootBuilder::singleton()->build(Security::getCurrentUser()))
            ->addHeader('Cache-Control', 'no-store');
    }

    public function getMenu(): HTTPResponse
    {
        return $this->createJsonResponse(200, ['items' => MenuBuilder::singleton()->build(Security::getCurrentUser())])
            ->addHeader('Cache-Control', 'no-store');
    }

    public function getSudoMode(HTTPRequest $request): HTTPResponse
    {
        return $this->createJsonResponse(200, ['active' => $this->hasSudoMode($request)])
            ->addHeader('Cache-Control', 'no-store');
    }

    public function activateSudoMode(HTTPRequest $request): HTTPResponse
    {
        $this->assertSession();
        $data = $this->parseJsonBody($request);
        $password = $data['password'] ?? null;
        if (!is_string($password) || $password === '' || !$this->isPasswordOfCurrentUser($password)) {
            throw new ApiException(
                422,
                'validation_failed',
                _t(__CLASS__ . '.INVALID_PASSWORD', 'The password is incorrect.'),
                'password'
            );
        }
        $this->getSudoModeService()->activate($request->getSession());
        return HTTPResponse::create('', 204);
    }

    public function listTokens(): HTTPResponse
    {
        $items = [];
        foreach (ApiToken::get()->filter('MemberID', Security::getCurrentUser()->ID) as $token) {
            $items[] = ['ID' => $token->ID, 'name' => $token->Name, 'expires' => $token->Expires];
        }
        return $this->createJsonResponse(200, ['items' => $items])->addHeader('Cache-Control', 'no-store');
    }

    public function createToken(HTTPRequest $request): HTTPResponse
    {
        $this->assertSession();
        if (!$this->getSudoModeService()->check($request->getSession())) {
            throw new ApiException(
                403,
                'sudo_required',
                _t(__CLASS__ . '.SUDO_REQUIRED', 'Confirm your password to make this change.')
            );
        }
        $data = $this->parseJsonBody($request);
        foreach (array_keys($data) as $key) {
            if (!in_array($key, ['name', 'lifetime'], true)) {
                throw new ApiException(
                    422,
                    'field_not_writable',
                    _t(__CLASS__ . '.FIELD_NOT_WRITABLE', 'This field cannot be written.'),
                    (string) $key
                );
            }
        }
        $name = $data['name'] ?? null;
        if (!is_string($name) || mb_strlen($name) < 1 || mb_strlen($name) > 100) {
            throw new ApiException(
                422,
                'validation_failed',
                _t(__CLASS__ . '.INVALID_TOKEN_NAME', 'The name must have 1 to 100 characters.'),
                'name'
            );
        }
        $lifetime = $data['lifetime'] ?? 30 * 24 * 60 * 60;
        if (!is_int($lifetime) || $lifetime < 60 || $lifetime > 31536000) {
            throw new ApiException(
                422,
                'validation_failed',
                _t(__CLASS__ . '.INVALID_TOKEN_LIFETIME', 'The lifetime must be a whole number of seconds, from 60 to 31536000.'),
                'lifetime'
            );
        }
        [$row, $token] = ApiToken::createForMember(Security::getCurrentUser(), $name, $lifetime);
        return $this->createJsonResponse(201, ['ID' => $row->ID, 'name' => $row->Name, 'expires' => $row->Expires, 'token' => $token])
            ->addHeader('Cache-Control', 'no-store');
    }

    public function deleteToken(HTTPRequest $request): HTTPResponse
    {
        $id = (string) $request->latestParam('ID');
        $token = ctype_digit($id) ? ApiToken::get()->filter(['ID' => $id, 'MemberID' => Security::getCurrentUser()->ID])->first() : null;
        if (!$token) {
            throw $this->createNotFound();
        }
        $token->delete();
        return HTTPResponse::create('', 204);
    }

    /**
     * A singleton has no ID in its address, so the same action answers both routes.
     */
    public function getFormSchema(HTTPRequest $request): HTTPResponse
    {
        $body = RecordlessFormHandler::singleton()->createSchema($request, (string) $request->latestParam('Name'), $this);
        return $this->createJsonResponse(200, $body)->addHeader('Cache-Control', 'no-store');
    }

    /**
     * The URL segment is <name>:validate. Nothing is stored.
     */
    public function validateForm(HTTPRequest $request): HTTPResponse
    {
        [$name, $action] = array_pad(explode(':', (string) $request->latestParam('Name'), 2), 2, '');
        if ($action !== 'validate') {
            throw $this->createNotFound();
        }
        $body = RecordlessFormHandler::singleton()->validate($request, $name, $this);
        return $this->createJsonResponse(200, $body)->addHeader('Cache-Control', 'no-store');
    }

    public function getRecord(HTTPRequest $request): HTTPResponse
    {
        $context = RecordResolver::singleton()->resolveRecord(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            (string) $request->latestParam('ID')
        );
        $data = RecordRepresenter::singleton()->represent($context);
        return $this->createJsonResponse(200, $data)
            ->addHeader('ETag', $data['meta']['etag'])
            ->addHeader('Cache-Control', 'no-store');
    }

    /**
     * The paged list of a resource. A singleton has no list, so its address answers its record.
     */
    public function listRecords(HTTPRequest $request): HTTPResponse
    {
        $module = (string) $request->latestParam('Module');
        $resource = (string) $request->latestParam('Resource');
        $served = ResourceRegistry::singleton()->findByAddress($module, $resource);
        if ($served && $served->isSingleton()) {
            return $this->getRecord($request);
        }
        if ($request->getVar('context') !== null) {
            $body = OptionsResolver::singleton()->list($request, $this, $module, $resource, Security::getCurrentUser());
            return $this->createJsonResponse(200, $body)->addHeader('Cache-Control', 'no-store');
        }
        $entry = RecordResolver::singleton()->resolveCollection($request, $module, $resource);
        $body = RecordLister::create()->list($request, $entry, Security::getCurrentUser());
        return $this->createJsonResponse(200, $body)->addHeader('Cache-Control', 'private');
    }

    /**
     * PATCH /<resource>: the list batch of a resource, or the record write of a singleton
     */
    public function patchResource(HTTPRequest $request): HTTPResponse
    {
        $served = ResourceRegistry::singleton()->findByAddress(
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource')
        );
        return $served && !$served->isSingleton() ? $this->runListBatch($request) : $this->updateRecord($request);
    }

    public function updateRecord(HTTPRequest $request): HTTPResponse
    {
        $context = RecordResolver::singleton()->resolveRecord(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            (string) $request->latestParam('ID')
        );
        if (!$context->canEdit()) {
            throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_EDIT', 'You cannot edit this record.'));
        }
        $this->assertSudoMode($request, $context->getRecord());
        $this->assertIfMatch($request, $context);
        $this->patchRecord($context, $this->parseJsonBody($request));
        return $this->createWrittenResponse(200, $context);
    }

    /**
     * Writes the sent keys of a PATCH to the record of the context, and its position, in one transaction.
     *
     * @param array<string, mixed> $data The decoded JSON object
     * @throws ApiException 422 for a refused key or a validation failure, and nothing is written
     */
    public function patchRecord(ApiContext $context, array $data): void
    {
        $entry = $context->getEntry();
        if ($entry->isHierarchy()) {
            HierarchyResolver::singleton()->assertNoPositionKey($entry, $data);
        }
        $sortKey = $entry->getExplicitSort();
        $position = null;
        if ($sortKey !== null && $entry->getGroupField() !== null && array_key_exists($sortKey, $data)) {
            $position = PositionWriter::singleton()->parsePosition($data[$sortKey], $sortKey);
            unset($data[$sortKey]);
        }
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        if (ClassChanger::singleton()->isClassChange($context, $data)) {
            ClassChanger::singleton()->change($context, $form, $data);
            return;
        }
        $writer = RecordWriter::create();
        $writer->inTransaction(function () use ($writer, $context, $form, $data, $position, $entry) {
            if ($data || $position === null) {
                $writer->write($context, $form, $data);
            }
            if ($position !== null) {
                PositionWriter::singleton()->moveRecord($entry, $context->getRecord(), $position);
            }
        });
    }

    /**
     * PATCH /<resource> with {"items": [...]}: each item a partial PATCH of its record, each in its own transaction
     */
    private function runListBatch(HTTPRequest $request): HTTPResponse
    {
        $entry = RecordResolver::singleton()->resolveCollection(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource')
        );
        $this->assertSudoMode($request, DataObject::singleton($entry->getClassName()));
        $batch = ListBatch::singleton();
        $answer = $batch->run($this, $entry, $batch->parseItems($this->parseJsonBody($request)), Security::getCurrentUser());
        return $this->createJsonResponse(200, $answer)->addHeader('Cache-Control', 'no-store');
    }

    public function createRecord(HTTPRequest $request): HTTPResponse
    {
        if (str_contains((string) $request->latestParam('Resource'), ':')) {
            return $this->runCollectionAction($request);
        }
        $module = (string) $request->latestParam('Module');
        $resource = (string) $request->latestParam('Resource');
        $served = ResourceRegistry::singleton()->findByAddress($module, $resource);
        $uploader = $served ? $this->createUploader($request, $served) : null;
        if ($uploader) {
            return $this->createUpload($uploader, $request, RecordResolver::singleton()->resolveCollection($request, $module, $resource), null);
        }
        return $this->createNewRecord($request);
    }

    /**
     * POST /<resource>/<id>/children
     */
    public function createHierarchyChild(HTTPRequest $request): HTTPResponse
    {
        $parent = $this->resolveHierarchyParent($request);
        $uploader = $this->createUploader($request, $parent->getEntry());
        if ($uploader) {
            return $this->createUpload($uploader, $request, $parent->getEntry(), $parent->getRecord());
        }
        return $this->createNewRecord($request, $parent->getRecord());
    }

    /**
     * The uploader of the entry, when the request is an upload: its body is not JSON.
     */
    private function createUploader(HTTPRequest $request, ServedClass $entry): ?UploadHandler
    {
        $class = $entry->getUploaderClass();
        $isJson = str_starts_with(strtolower((string) $request->getHeader('Content-Type')), 'application/json');
        return $class === null || $isJson ? null : Injector::inst()->get($class);
    }

    /**
     * An upload at the root, or below the parent of a hierarchy resource. The answer reads the new record the way
     * the uploader's context says, and its Location is the address of that reading.
     */
    private function createUpload(UploadHandler $uploader, HTTPRequest $request, ServedClass $entry, ?DataObject $parent): HTTPResponse
    {
        $context = $uploader->upload($request, $entry, Security::getCurrentUser(), $parent);
        $data = $this->representWritten($context);
        return $this->createJsonResponse(201, $data)
            ->addHeader('ETag', $data['meta']['etag'])
            ->addHeader('Cache-Control', 'no-store')
            ->addHeader('Location', $data['links']['self']);
    }

    /**
     * GET /<resource>/types and GET /<resource>/<id>/types: the classes that may be created at the root or below a record
     */
    public function listHierarchyTypes(HTTPRequest $request): HTTPResponse
    {
        $member = Security::getCurrentUser();
        if ($request->latestParam('ID') === null) {
            $entry = RecordResolver::singleton()->resolveCollection(
                $request,
                (string) $request->latestParam('Module'),
                (string) $request->latestParam('Resource')
            );
            $parent = null;
        } else {
            $context = $this->resolveHierarchyParent($request);
            $entry = $context->getEntry();
            $parent = $context->getRecord();
        }
        if (!$entry->isHierarchy()) {
            throw $this->createNotFound();
        }
        return $this->createTypesResponse(HierarchyResolver::singleton()->listTypes($entry, $member, $parent));
    }

    /**
     * GET /<resource>/<id>/children: the viewable children, and the ancestors of the parent with the parent
     */
    public function listChildren(HTTPRequest $request): HTTPResponse
    {
        $parent = $this->resolveHierarchyParent($request);
        $entry = $parent->getEntry();
        $sort = $entry->getExplicitSort();
        $member = $parent->getMember();
        $body = RecordLister::create()->list(
            $request,
            $entry,
            $member,
            DataObject::get($entry->getClassName())->filter($entry->getGroupField(), $parent->getRecord()->ID),
            $sort === null ? [] : [$sort => 'ASC']
        );
        $body['meta'] = ['ancestors' => HierarchyResolver::singleton()->findAncestors($parent->getRecord(), $member, true)];
        return $this->createJsonResponse(200, $body)->addHeader('Cache-Control', 'private');
    }

    private function resolveHierarchyParent(HTTPRequest $request): ApiContext
    {
        $parent = $this->resolveRelationParent($request);
        return $parent->getEntry()->isHierarchy() ? $parent : throw $this->createNotFound();
    }

    /**
     * A create at the root, or below the parent of a hierarchy resource.
     */
    private function createNewRecord(HTTPRequest $request, ?DataObject $parent = null): HTTPResponse
    {
        // The class is read before the body is checked, so a user who cannot create gets 403 for any body
        $sent = json_decode((string) $request->getBody(), true);
        $class = is_array($sent) && is_string($sent['ClassName'] ?? null) ? $sent['ClassName'] : null;
        $context = RecordResolver::singleton()->resolveNew(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            $class,
            $parent
        );
        $this->assertSudoMode($request, $context->getRecord());
        $data = $this->parseJsonBody($request);
        unset($data['ClassName']);
        if ($context->getEntry()->isHierarchy()) {
            HierarchyResolver::singleton()->assertNoGroupField($context->getEntry(), $data);
        }
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        RecordWriter::create()->write($context, $form, $data);
        $record = $context->getRecord();
        return $this->createWrittenResponse(201, $context)
            ->addHeader('Location', $context->getEntry()->getRecordLink($record));
    }

    /**
     * POST /<resource>/<id>:<action>
     */
    public function runRecordAction(HTTPRequest $request): HTTPResponse
    {
        $parts = explode(':', (string) $request->latestParam('ID'), 2);
        if (count($parts) !== 2) {
            throw $this->createNotFound();
        }
        [$id, $name] = $parts;
        $context = RecordResolver::singleton()->resolveRecord(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            $id
        );
        $registry = ActionRegistry::singleton();
        $definition = $registry->findRecordAction($name, $context->getRecord()::class);
        if (!$definition) {
            throw $registry->isDeclared($name)
                ? $this->createActionNotAvailable()
                : $this->createNotFound();
        }
        $runner = ActionRunner::singleton();
        $runner->assertRecordAllowed($definition, $context);
        $this->assertSudoMode($request, $context->getRecord());
        $this->assertIfMatch($request, $context);
        $result = $runner->runRecordAction($definition, $context, $this->parseJsonBody($request));
        return $this->createActionResponse($context, $result);
    }

    /**
     * POST /<resource>:<action>
     */
    private function runCollectionAction(HTTPRequest $request): HTTPResponse
    {
        [$resource, $name] = explode(':', (string) $request->latestParam('Resource'), 2);
        $entry = RecordResolver::singleton()->resolveCollection($request, (string) $request->latestParam('Module'), $resource);
        $definition = ActionRegistry::singleton()->findCollectionAction($name, $entry->getClassName());
        if (!$definition) {
            return $this->runBatchAction($request, $entry, $name);
        }
        $member = Security::getCurrentUser();
        ActionRunner::singleton()->assertCollectionAllowed($definition, $entry, $member);
        $this->assertSudoMode($request, DataObject::singleton($entry->getClassName()));
        return ActionRunner::singleton()->runCollectionAction($definition, $this->parseJsonBody($request), $member);
    }

    /**
     * POST /<resource>:<action> with {"ids": [...]}: a record action on each record
     */
    private function runBatchAction(HTTPRequest $request, ServedClass $entry, string $name): HTTPResponse
    {
        if ($entry->isSingleton() || !ActionRegistry::singleton()->isRecordActionOfResource($name, $entry->getClassName())) {
            throw $this->createNotFound();
        }
        $this->assertSudoMode($request, DataObject::singleton($entry->getClassName()));
        $batch = ActionBatch::singleton();
        [$ids, $data] = $batch->parseBody($this->parseJsonBody($request));
        $answer = $batch->run(
            $entry,
            $name,
            $ids,
            $data,
            Security::getCurrentUser(),
            fn (DataObject $record) => $this->assertSudoMode($request, $record)
        );
        return $this->createJsonResponse(200, $answer)->addHeader('Cache-Control', 'no-store');
    }

    /**
     * GET /<resource>/<id>/<name>: a sub-resource list, which wins over a relation of the same segment, or a relation list
     */
    public function listRelation(HTTPRequest $request): HTTPResponse
    {
        $parent = $this->resolveRelationParent($request);
        $segment = (string) $request->latestParam('Relation');
        $subResource = ModuleRouteRegistry::singleton()->getSubResources()[$segment] ?? null;
        if ($subResource) {
            $handler = isset($subResource['list']) ? Injector::inst()->get($subResource['list']) : null;
            if (!$handler || !$handler->appliesTo($parent->getRecord())) {
                throw $this->createNotFound();
            }
            return $this->createJsonResponse(200, $handler->listSubResource($request, $parent, $this))
                ->addHeader('Cache-Control', 'private');
        }
        [$name, $kind, , $childEntry] = $this->findRelation($parent, $segment);
        $member = $parent->getMember();
        $writer = RelationWriter::singleton();
        $writer->assertOffered($parent, $name, false);
        if (!$childEntry->canViewCollection($member)) {
            throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_VIEW', 'You cannot view this collection.'));
        }
        $list = $writer->createList($parent->getRecord(), $kind, $name);
        $fields = $writer->findJoinFields($list);
        $body = RecordLister::create()->list(
            $request,
            $childEntry,
            $member,
            $list,
            $writer->createDefaultOrder($parent, $childEntry, $name, $list),
            fn (array $item, DataObject $child) => $fields ? $item + ['join' => $writer->readJoin($list, $child, $fields)] : $item
        );
        return $this->createJsonResponse(200, $body)->addHeader('Cache-Control', 'private');
    }

    /**
     * GET /<resource>/<id>/<name>/<item>: the item of a sub-resource that has an item handler
     */
    public function readSubResource(HTTPRequest $request): HTTPResponse
    {
        $parent = $this->resolveRelationParent($request);
        $subResource = ModuleRouteRegistry::singleton()->getSubResources()[(string) $request->latestParam('Relation')] ?? null;
        $handler = isset($subResource['item']) ? Injector::inst()->get($subResource['item']) : null;
        if (!$handler || !$handler->appliesTo($parent->getRecord())) {
            throw $this->createNotFound();
        }
        return $this->createJsonResponse(200, $handler->readSubResource($request, $parent, (string) $request->latestParam('Child'), $this))
            ->addHeader('Cache-Control', 'private');
    }

    /**
     * PUT /<resource>/<id>/<relation>/<child>
     */
    public function linkChild(HTTPRequest $request): HTTPResponse
    {
        [$parent, $name, $kind, $childClass, $childEntry] = $this->resolveRelationWrite($request);
        $child = $this->resolveRelationChild($request, $childEntry, $childClass);
        $member = $parent->getMember();
        if ($kind === 'has_many') {
            if (!$child->canEdit($member)) {
                throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_EDIT', 'You cannot edit this record.'));
            }
            $this->assertSudoMode($request, $child);
        }
        $this->assertIfMatch($request, $parent);
        $writer = RelationWriter::singleton();
        $list = $writer->createList($parent->getRecord(), $kind, $name);
        $values = $writer->parseJoin($this->parseJsonBody($request, true), $writer->findJoinFields($list));
        RecordWriter::create()->inTransaction(function () use ($writer, $list, $child, $values) {
            $guard = LiveTableGuard::singleton();
            $liveBefore = $guard->snapshot($child);
            $writer->link($list, $child, $values);
            $guard->assertUnchanged($child, $liveBefore);
        });
        return HTTPResponse::create('', 204);
    }

    /**
     * GET /<resource>/<id>/<relation>/types: the classes a child of the relation may have
     */
    public function listChildTypes(HTTPRequest $request): HTTPResponse
    {
        $parent = $this->resolveRelationParent($request);
        [$name, , , $childEntry] = $this->findRelation($parent, (string) $request->latestParam('Relation'));
        return $this->createTypesResponse(RelationResolver::singleton()->listChildTypes($parent, $name, $childEntry));
    }

    /**
     * @param string[] $classNames
     */
    private function createTypesResponse(array $classNames): HTTPResponse
    {
        $items = [];
        foreach ($classNames as $className) {
            $singleton = $className::singleton();
            $item = ['className' => $className, 'title' => (string) $singleton->i18n_singular_name()];
            $description = $singleton->i18n_classDescription();
            $items[] = $description ? $item + ['description' => $description] : $item;
        }
        return $this->createJsonResponse(200, ['items' => $items, 'total' => count($items)])
            ->addHeader('Cache-Control', 'private');
    }

    /**
     * POST /<resource>/<id>/<relation>: creates a child below the parent, and links it to a many_many
     */
    public function createChild(HTTPRequest $request): HTTPResponse
    {
        [$parent, $name, $kind, , $childEntry] = $this->resolveRelationWrite($request);
        $this->assertIfMatch($request, $parent);
        $sent = json_decode((string) $request->getBody(), true);
        $class = is_array($sent) && is_string($sent['ClassName'] ?? null) ? $sent['ClassName'] : null;
        $writer = RelationWriter::singleton();
        $writer->assertNoForeignKey($parent->getRecord(), $name, is_array($sent) ? $sent : []);
        $record = $writer->createChild($parent, $name, $childEntry, $class);
        $this->assertSudoMode($request, $record);
        $data = $this->parseJsonBody($request);
        unset($data['ClassName']);
        $context = ApiContext::create($parent->getMember(), $childEntry, $record, false);
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        RecordWriter::create()->inTransaction(function () use ($writer, $parent, $name, $kind, $context, $form, $data, $record) {
            RecordWriter::create()->write($context, $form, $data);
            if ($kind === 'many_many') {
                $writer->link($writer->createList($parent->getRecord(), $kind, $name), $record, []);
            }
        });
        return $this->createWrittenResponse(201, $context)
            ->addHeader('Location', $childEntry->getRecordLink($record));
    }

    /**
     * PATCH /<resource>/<id>/<relation>: several children in one request
     */
    public function batchRelation(HTTPRequest $request): HTTPResponse
    {
        [$parent, $name, $kind, $childClass, $childEntry] = $this->resolveRelationWrite($request);
        $this->assertIfMatch($request, $parent);
        $batch = RelationBatch::singleton();
        $items = $batch->parseItems($this->parseJsonBody($request));
        $answer = $kind === 'has_many'
            ? $batch->writeRows($this, $parent, $name, $childEntry, $childClass, $items, fn (DataObject $row) => $this->assertSudoMode($request, $row))
            : $batch->writeJoins($parent, $kind, $name, $childEntry, $items);
        return $this->createJsonResponse(200, ['items' => $answer])->addHeader('Cache-Control', 'no-store');
    }

    /**
     * PATCH /<resource>/<id>/<relation>/<child>: the join fields of a child, answered as its list item
     */
    public function updateJoin(HTTPRequest $request): HTTPResponse
    {
        [$parent, $name, $kind, $childClass, $childEntry] = $this->resolveRelationWrite($request);
        $child = $this->resolveRelationChild($request, $childEntry, $childClass);
        $writer = RelationWriter::singleton();
        $list = $writer->createList($parent->getRecord(), $kind, $name);
        if (!$list->byID($child->ID)) {
            throw $this->createNotFound();
        }
        if (!$list instanceof ManyManyList && !$list instanceof ManyManyThroughList) {
            throw $this->createNotFound();
        }
        $this->assertIfMatch($request, $parent);
        $fields = $writer->findJoinFields($list);
        $data = $this->parseJsonBody($request);
        $sortField = $parent->getEntry()->getRelationSort($name);
        $position = null;
        if ($sortField !== '' && array_key_exists($sortField, $data)) {
            $position = PositionWriter::singleton()->parsePosition($data[$sortField], $sortField);
            unset($data[$sortField]);
        }
        $values = $writer->parseJoin($data, $fields);
        RecordWriter::create()->inTransaction(function () use ($writer, $list, $child, $values, $position, $parent, $name, $sortField) {
            $writer->updateJoin($list, $child, $values);
            if ($position !== null) {
                PositionWriter::singleton()->moveLinked($parent->getRecord(), $name, $list, $sortField, [(string) $child->ID => $position]);
            }
        });
        return $this->createJsonResponse(200, $writer->representLinked($parent, $kind, $name, $childEntry, (string) $child->ID))
            ->addHeader('Cache-Control', 'no-store');
    }

    /**
     * DELETE /<resource>/<id>/<relation>/<child>: unlinks a many_many child, deletes a has_many row
     */
    public function unlinkChild(HTTPRequest $request): HTTPResponse
    {
        [$parent, $name, $kind, $childClass, $childEntry] = $this->resolveRelationWrite($request);
        $child = $this->resolveRelationChild($request, $childEntry, $childClass);
        $writer = RelationWriter::singleton();
        $list = $writer->createList($parent->getRecord(), $kind, $name);
        if (!$list->byID($child->ID)) {
            throw $this->createNotFound();
        }
        $childContext = ApiContext::create($parent->getMember(), $childEntry, $child, false);
        if ($kind === 'has_many') {
            if (!$childContext->canDelete()) {
                throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_DELETE', 'You cannot delete this record.'));
            }
            $this->assertSudoMode($request, $child);
        }
        $this->assertIfMatch($request, $parent);
        if ($kind === 'has_many') {
            RecordWriter::create()->delete($childContext);
        } else {
            RecordWriter::create()->inTransaction(fn () => $list->removeByID($child->ID));
        }
        return HTTPResponse::create('', 204);
    }

    private function resolveRelationParent(HTTPRequest $request): ApiContext
    {
        return RecordResolver::singleton()->resolveRecord(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            (string) $request->latestParam('ID')
        );
    }

    /**
     * @return array{string, string, string, ServedClass} The relation name, its kind, its target class and its child entry
     * @throws ApiException 404 when the segment is a sub-resource, a route word or no relation with a served child
     */
    private function findRelation(ApiContext $parent, string $segment): array
    {
        $found = isset(ModuleRouteRegistry::singleton()->getSubResources()[$segment])
            ? null
            : RelationResolver::singleton()->findBySegment($parent->getRecord(), $segment);
        return $found ?? throw $this->createNotFound();
    }

    /**
     * The parent and relation of a write, after the access checks and before the child is read: the parent's form
     * offers the relation and the user can edit the parent, and sudo mode is active.
     *
     * @return array{ApiContext, string, string, string, ServedClass}
     */
    private function resolveRelationWrite(HTTPRequest $request): array
    {
        $parent = $this->resolveRelationParent($request);
        [$name, $kind, $childClass, $childEntry] = $this->findRelation($parent, (string) $request->latestParam('Relation'));
        RelationWriter::singleton()->assertOffered($parent, $name, true);
        $this->assertSudoMode($request, $parent->getRecord());
        return [$parent, $name, $kind, $childClass, $childEntry];
    }

    /**
     * @throws ApiException 404 when the child is not viewable, not served by the entry or not of the relation's class
     */
    private function resolveRelationChild(HTTPRequest $request, ServedClass $childEntry, string $childClass): DataObject
    {
        $child = RecordResolver::singleton()->findRecord(
            $childEntry,
            Security::getCurrentUser(),
            (string) $request->latestParam('Child')
        );
        return $child instanceof $childClass ? $child : throw $this->createNotFound();
    }

    public function deleteRecord(HTTPRequest $request): HTTPResponse
    {
        $context = RecordResolver::singleton()->resolveRecord(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            (string) $request->latestParam('ID')
        );
        if (!$context->canDelete()) {
            throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_DELETE', 'You cannot delete this record.'));
        }
        $this->assertSudoMode($request, $context->getRecord());
        RecordWriter::create()->delete($context);
        return HTTPResponse::create('', 204);
    }

    /**
     * The form of a saved record or a singleton, for the current user and the variant the request names.
     */
    public function getSchema(HTTPRequest $request): HTTPResponse
    {
        $context = RecordResolver::singleton()->resolveRecord(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            (string) $request->latestParam('ID')
        );
        return $this->createSchemaResponse($context);
    }

    public function getNewSchema(HTTPRequest $request): HTTPResponse
    {
        $query = $request->getVar('context');
        $context = RecordResolver::singleton()->resolveNew(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            is_array($query) && is_string($query['class'] ?? null) ? $query['class'] : null
        );
        return $this->createSchemaResponse($context);
    }

    /**
     * Reloads the record, so the answer shows what was stored.
     */
    private function createWrittenResponse(int $status, ApiContext $context): HTTPResponse
    {
        $data = $this->representWritten($context);
        return $this->createJsonResponse($status, $data)
            ->addHeader('ETag', $data['meta']['etag'])
            ->addHeader('Cache-Control', 'no-store');
    }

    /**
     * The full representation of the record of the context, reloaded, so it shows what was stored.
     *
     * @return array<string, mixed>
     */
    public function representWritten(ApiContext $context): array
    {
        $written = $context->getRecord();
        $reloaded = ApiContext::create(
            $context->getMember(),
            $context->getEntry(),
            DataObject::get_by_id($context->getEntry()->getClassName(), $written->ID),
            false,
            $context->getVariant()
        );
        return RecordRepresenter::singleton()->represent($reloaded);
    }

    /**
     * The return value of a record action decides the answer.
     */
    private function createActionResponse(ApiContext $context, mixed $result): HTTPResponse
    {
        if ($result instanceof HTTPResponse) {
            return $result;
        }
        if (is_array($result)) {
            return $this->createJsonResponse(200, $result)->addHeader('Cache-Control', 'no-store');
        }
        if ($result instanceof DataObject) {
            $entry = ResourceRegistry::singleton()->findForClass($result::class) ?? $context->getEntry();
            $created = ApiContext::create($context->getMember(), $entry, $result, false);
            return $this->createWrittenResponse(201, $created)
                ->addHeader('Location', $entry->getRecordLink($result));
        }
        $record = $context->getRecord();
        // The record is gone when the action removed it
        if (!DataObject::get_by_id($record->ClassName, $record->ID)) {
            return HTTPResponse::create('', 204);
        }
        return $this->createWrittenResponse(200, $context);
    }

    private function createActionNotAvailable(): ApiException
    {
        return new ApiException(
            422,
            'action_not_available',
            _t(__CLASS__ . '.ACTION_NOT_AVAILABLE', 'The action does not apply to this record.')
        );
    }

    private function createSchemaResponse(ApiContext $context): HTTPResponse
    {
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        $answer = ServedSchemaFactory::singleton()->createSchema($form, $context);
        $response = $this->createJsonResponse(200, $answer)->addHeader('Cache-Control', 'no-store');
        return isset($answer['etag']) ? $response->addHeader('ETag', $answer['etag']) : $response;
    }

    public function Link($action = null)
    {
        return Controller::join_links(AdminRootController::admin_url(), 'api', $action);
    }

    public function createNotFound(): ApiException
    {
        return new ApiException(404, 'not_found', _t(__CLASS__ . '.NOT_FOUND', 'The address does not exist.'));
    }

    /**
     * @return array<string, mixed> The decoded JSON object
     * @throws ApiException 415 when the body is not JSON, 400 when it is not a JSON object
     */
    public function parseJsonBody(HTTPRequest $request, bool $isEmptyAllowed = false): array
    {
        if ($isEmptyAllowed && trim((string) $request->getBody()) === '') {
            return [];
        }
        if (!str_starts_with(strtolower((string) $request->getHeader('Content-Type')), 'application/json')) {
            throw new ApiException(
                415,
                'unsupported_media_type',
                _t(__CLASS__ . '.UNSUPPORTED_MEDIA_TYPE', 'The body must be JSON.')
            );
        }
        $body = (string) $request->getBody();
        // Only an object is accepted, and assoc decoding cannot tell {} from []
        if (!(json_decode($body) instanceof stdClass)) {
            throw new ApiException(
                400,
                'invalid_json',
                _t(__CLASS__ . '.INVALID_JSON', 'The body must be a JSON object.')
            );
        }
        return json_decode($body, true);
    }

    private function getSudoModeService(): SudoModeServiceInterface
    {
        return Injector::inst()->get(SudoModeServiceInterface::class);
    }

    private function isPasswordOfCurrentUser(string $password): bool
    {
        $member = Security::getCurrentUser();
        if (!$member) {
            return false;
        }
        $result = ValidationResult::create();
        foreach (Security::singleton()->getApplicableAuthenticators(Authenticator::CHECK_PASSWORD) as $authenticator) {
            $authenticator->checkPassword($member, $password, $result);
            if (!$result->isValid()) {
                return false;
            }
        }
        return $result->isValid();
    }

    /**
     * @throws ApiException 403 when the model needs sudo mode and the session has not got it
     */
    private function assertSudoMode(HTTPRequest $request, DataObject $record): void
    {
        if (!Sabotage::isOn('no-sudo') && $record->getRequireSudoMode() && !$this->hasSudoMode($request)) {
            throw new ApiException(
                403,
                'sudo_required',
                _t(__CLASS__ . '.SUDO_REQUIRED', 'Confirm your password to make this change.')
            );
        }
    }

    /**
     * Compares If-Match with the token of the variant the request names.
     *
     * @throws ApiException 412 with the current token in its ETag header, 428 when the config needs a header and there is none
     */
    private function assertIfMatch(HTTPRequest $request, ApiContext $context): void
    {
        $header = trim((string) $request->getHeader('If-Match'));
        if ($header === '') {
            if (static::config()->get('require_if_match')) {
                throw new ApiException(
                    428,
                    'precondition_required',
                    _t(__CLASS__ . '.PRECONDITION_REQUIRED', 'Send the If-Match header with the token of the record you read.')
                );
            }
            return;
        }
        $this->assertToken($header, $context);
    }

    /**
     * Compares a token, or a comma-separated list of tokens, with the current token of the variant of the context.
     *
     * @throws ApiException 412 with the current token in its ETag header
     */
    public function assertToken(string $header, ApiContext $context): void
    {
        if ($header === '*') {
            return;
        }
        $record = $context->getRecord();
        $current = RecordRepresenter::singleton()->createEtag(
            $record,
            RecordRepresenter::singleton()->representValues($record, ServedFormFactory::singleton()->createFields($context))
        );
        $sent = array_map('trim', explode(',', $header));
        if (!in_array($current, $sent, true)) {
            $exception = new ApiException(
                412,
                'edit_conflict',
                _t(__CLASS__ . '.EDIT_CONFLICT', 'Someone else has changed this record. Reload it and try again.')
            );
            $exception->getResponse()->addHeader('ETag', $current);
            throw $exception;
        }
    }

    private function createJsonResponse(int $status, array $data): HTTPResponse
    {
        return HTTPResponse::create(json_encode($data, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE), $status)
            ->addHeader('Content-Type', 'application/json');
    }

    /**
     * Sudo mode is a fact about a session, so a bearer request never has it.
     */
    private function hasSudoMode(HTTPRequest $request): bool
    {
        return !$this->isBearerRequest && $this->getSudoModeService()->check($request->getSession());
    }

    /**
     * @throws ApiException 403 when the request is a bearer request
     */
    private function assertSession(): void
    {
        if ($this->isBearerRequest) {
            throw new ApiException(
                403,
                'session_required',
                _t(__CLASS__ . '.SESSION_REQUIRED', 'This needs a login session, not a token.')
            );
        }
    }

    /**
     * An Authorization header makes the request act as the owner of its token and never falls back to the session.
     *
     * @throws ApiException 401 for a missing session user or an invalid token
     */
    private function authenticate(HTTPRequest $request): void
    {
        $header = $request->getHeader('Authorization');
        if ($header === null || $header === '') {
            $this->assertLoggedIn();
            return;
        }
        $owner = null;
        $parts = explode(' ', trim($header), 2);
        if (count($parts) === 2 && strtolower($parts[0]) === 'bearer') {
            $owner = ApiToken::findOwner(trim($parts[1]));
        }
        if (!$owner) {
            if (Sabotage::isOn('bearer-session-fallback')) {
                $this->assertLoggedIn();
                return;
            }
            throw new ApiException(
                401,
                'invalid_token',
                _t(__CLASS__ . '.INVALID_TOKEN', 'The token is missing, invalid or expired.')
            );
        }
        $this->isBearerRequest = true;
        Security::setCurrentUser($owner);
    }

    private function assertLoggedIn(): void
    {
        if (!Security::getCurrentUser()) {
            throw new ApiException(
                401,
                'unauthenticated',
                _t(__CLASS__ . '.UNAUTHENTICATED', 'You must be logged in to use the admin API.')
            );
        }
    }

    private function assertValidCsrfToken(HTTPRequest $request): void
    {
        // The session holds the token, because FunctionalTest swaps SecurityToken::inst() for a null token
        $expected = $request->getSession()->get(SecurityToken::get_default_name());
        $sent = (string) $request->getHeader('X-SecurityID');
        if (!is_string($expected) || $expected === '' || $sent === '' || !hash_equals($expected, $sent)) {
            throw new ApiException(
                403,
                'invalid_csrf_token',
                _t(__CLASS__ . '.INVALID_CSRF_TOKEN', 'The security token is missing or invalid.')
            );
        }
    }

    private function popIfCurrent(): void
    {
        if (Controller::curr() === $this) {
            $this->popCurrent();
        }
    }
}
