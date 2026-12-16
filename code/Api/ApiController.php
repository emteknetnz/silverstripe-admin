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
        'GET framework/sudo-mode' => 'getSudoMode',
        'POST framework/sudo-mode' => 'activateSudoMode',
        'GET $Module!/$Resource!/new/schema' => 'getNewSchema',
        'GET $Module!/$Resource!/$ID!/schema' => 'getSchema',
        'GET $Module!/$Resource!/schema' => 'getSchema',
        'GET $Module!/$Resource!/$ID!' => 'getRecord',
        'GET $Module!/$Resource!' => 'listRecords',
        'PATCH $Module!/$Resource!/$ID!' => 'updateRecord',
        'PATCH $Module!/$Resource!' => 'updateRecord',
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
        'getSudoMode' => true,
        'activateSudoMode' => true,
        'getRecord' => true,
        'listRecords' => true,
        'getSchema' => true,
        'getNewSchema' => true,
        'updateRecord' => true,
        'createRecord' => true,
        'runRecordAction' => true,
        'deleteRecord' => true,
    ];

    private string $resourceRest = '';

    public function handleRequest(HTTPRequest $request): HTTPResponse
    {
        try {
            $handle = function () use ($request): HTTPResponse {
                $this->assertLoggedIn();
                if (!Sabotage::isOn('no-csrf') && !in_array($request->httpMethod(), ['GET', 'HEAD'], true)) {
                    $this->assertValidCsrfToken($request);
                }
                return parent::handleRequest($request);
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
        return $this->createJsonResponse(200, ['active' => $this->getSudoModeService()->check($request->getSession())])
            ->addHeader('Cache-Control', 'no-store');
    }

    public function activateSudoMode(HTTPRequest $request): HTTPResponse
    {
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

    /**
     * A singleton has no ID in its address, so the same action answers both routes.
     */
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
        $data = $this->parseJsonBody($request);
        $form = ServedFormFactory::singleton()->createForm($context, $this);
        RecordWriter::create()->write($context, $form, $data);
        return $this->createWrittenResponse(200, $context);
    }

    public function createRecord(HTTPRequest $request): HTTPResponse
    {
        if (str_contains((string) $request->latestParam('Resource'), ':')) {
            return $this->runCollectionAction($request);
        }
        // The class is read before the body is checked, so a user who cannot create gets 403 for any body
        $sent = json_decode((string) $request->getBody(), true);
        $class = is_array($sent) && is_string($sent['ClassName'] ?? null) ? $sent['ClassName'] : null;
        $context = RecordResolver::singleton()->resolveNew(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            $class
        );
        $this->assertSudoMode($request, $context->getRecord());
        $data = $this->parseJsonBody($request);
        unset($data['ClassName']);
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
            throw $this->createNotFound();
        }
        $member = Security::getCurrentUser();
        ActionRunner::singleton()->assertCollectionAllowed($definition, $entry, $member);
        $this->assertSudoMode($request, DataObject::singleton($entry->getClassName()));
        return ActionRunner::singleton()->runCollectionAction($definition, $this->parseJsonBody($request), $member);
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
        $written = $context->getRecord();
        $reloaded = ApiContext::create(
            $context->getMember(),
            $context->getEntry(),
            DataObject::get_by_id($written->ClassName, $written->ID),
            false,
            $context->getVariant()
        );
        $data = RecordRepresenter::singleton()->represent($reloaded);
        return $this->createJsonResponse($status, $data)
            ->addHeader('ETag', $data['meta']['etag'])
            ->addHeader('Cache-Control', 'no-store');
    }

    /**
     * The return value of a record action decides the answer.
     */
    private function createActionResponse(ApiContext $context, mixed $result): HTTPResponse
    {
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
        if (!Sabotage::isOn('no-sudo') && $record->getRequireSudoMode() && !$this->getSudoModeService()->check($request->getSession())) {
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
