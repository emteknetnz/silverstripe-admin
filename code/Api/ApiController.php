<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use Psr\Log\LoggerInterface;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\Admin\Api\Forms\RecordlessFormHandler;
use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Admin\Api\Records\RecordResolver;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Control\Controller;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Control\HTTPResponse_Exception;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Core\Validation\ValidationResult;
use SilverStripe\Forms\HTMLEditor\HTMLEditorConfig;
use SilverStripe\Forms\HTMLEditor\HTMLEditorField;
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
        'POST $Module!/$Resource!/$ID!' => 'runRecordOperation',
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
        'runRecordOperation' => true,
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
                $previousEditorConfig = HTMLEditorConfig::get_active_identifier();
                try {
                    $this->authenticate($request);
                    // Forms use the editor config of the user's groups, so it is chosen before any form is built
                    HTMLEditorConfig::set_active_identifier(Security::getCurrentUser()->getHtmlEditorConfigForCMS());
                    // Jig sabotage switch, removed before the pull requests (see Sabotage)
                    if (Sabotage::isOn('editor-skips-sanitiser')) {
                        Config::modify()->set(HTMLEditorField::class, 'sanitise_server_side', false);
                    }
                    // Jig sabotage switch, removed before the pull requests (see Sabotage)
                    if (!$this->isBearerRequest && !Sabotage::isOn('no-csrf') && !in_array($request->httpMethod(), ['GET', 'HEAD'], true)) {
                        $this->checkValidCsrfToken($request);
                    }
                    return parent::handleRequest($request);
                } finally {
                    HTMLEditorConfig::set_active_identifier($previousEditorConfig);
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
            // <name>:<operation> reaches the handler as ':<operation>', so it differs from the item <name>/<action>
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
        $this->checkSession();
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
        $this->checkSession();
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
        [$name, $operation] = array_pad(explode(':', (string) $request->latestParam('Name'), 2), 2, '');
        if ($operation !== 'validate') {
            throw $this->createNotFound();
        }
        $body = RecordlessFormHandler::singleton()->validate($request, $name, $this);
        return $this->createJsonResponse(200, $body)->addHeader('Cache-Control', 'no-store');
    }

    public function getRecord(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->getRecord($request);
    }

    public function listRecords(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->listRecords($request);
    }

    public function patchResource(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->patchResource($request);
    }

    public function updateRecord(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->updateRecord($request);
    }

    /**
     * @param array<string, mixed> $data The decoded JSON object
     * @throws ApiException 422 for a refused key or a validation failure, and nothing is written
     */
    public function patchRecord(ApiContext $context, array $data): void
    {
        RecordRouteHandler::create($this)->patchRecord($context, $data);
    }

    public function createRecord(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->createRecord($request);
    }

    public function createHierarchyChild(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->createHierarchyChild($request);
    }

    public function listHierarchyTypes(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->listHierarchyTypes($request);
    }

    public function listChildren(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->listChildren($request);
    }

    public function deleteRecord(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->deleteRecord($request);
    }

    public function getSchema(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->getSchema($request);
    }

    public function getNewSchema(HTTPRequest $request): HTTPResponse
    {
        return RecordRouteHandler::create($this)->getNewSchema($request);
    }

    public function runRecordOperation(HTTPRequest $request): HTTPResponse
    {
        return OperationRouteHandler::create($this)->runRecordOperation($request);
    }

    public function listRelation(HTTPRequest $request): HTTPResponse
    {
        return RelationRouteHandler::create($this)->listRelation($request);
    }

    public function readSubResource(HTTPRequest $request): HTTPResponse
    {
        return RelationRouteHandler::create($this)->readSubResource($request);
    }

    public function linkChild(HTTPRequest $request): HTTPResponse
    {
        return RelationRouteHandler::create($this)->linkChild($request);
    }

    public function listChildTypes(HTTPRequest $request): HTTPResponse
    {
        return RelationRouteHandler::create($this)->listChildTypes($request);
    }

    public function createChild(HTTPRequest $request): HTTPResponse
    {
        return RelationRouteHandler::create($this)->createChild($request);
    }

    public function batchRelation(HTTPRequest $request): HTTPResponse
    {
        return RelationRouteHandler::create($this)->batchRelation($request);
    }

    public function updateJoin(HTTPRequest $request): HTTPResponse
    {
        return RelationRouteHandler::create($this)->updateJoin($request);
    }

    public function unlinkChild(HTTPRequest $request): HTTPResponse
    {
        return RelationRouteHandler::create($this)->unlinkChild($request);
    }

    /**
     * @param string[] $classNames
     */
    public function createTypesResponse(array $classNames): HTTPResponse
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

    public function resolveRelationParent(HTTPRequest $request): ApiContext
    {
        return RecordResolver::singleton()->resolveRecord(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            (string) $request->latestParam('ID')
        );
    }

    /**
     * Reloads the record, so the answer shows what was stored.
     */
    public function createWrittenResponse(int $status, ApiContext $context): HTTPResponse
    {
        $data = RecordRepresenter::singleton()->representWritten($context);
        return $this->createJsonResponse($status, $data)
            ->addHeader('ETag', $data['meta']['etag'])
            ->addHeader('Cache-Control', 'no-store');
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
    public function checkSudoMode(HTTPRequest $request, DataObject $record): void
    {
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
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
    public function checkIfMatch(HTTPRequest $request, ApiContext $context): void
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
        $this->checkToken($header, $context);
    }

    /**
     * Compares a token, or a comma-separated list of tokens, with the current token of the variant of the context.
     *
     * @throws ApiException 412 with the current token in its ETag header
     */
    public function checkToken(string $header, ApiContext $context): void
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

    public function createJsonResponse(int $status, array $data): HTTPResponse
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
    private function checkSession(): void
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
            $this->checkLoggedIn();
            return;
        }
        $owner = null;
        $parts = explode(' ', trim($header), 2);
        if (count($parts) === 2 && strtolower($parts[0]) === 'bearer') {
            $owner = ApiToken::findOwner(trim($parts[1]));
        }
        if (!$owner) {
            // Jig sabotage switch, removed before the pull requests (see Sabotage)
            if (Sabotage::isOn('bearer-session-fallback')) {
                $this->checkLoggedIn();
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

    private function checkLoggedIn(): void
    {
        if (!Security::getCurrentUser()) {
            throw new ApiException(
                401,
                'unauthenticated',
                _t(__CLASS__ . '.UNAUTHENTICATED', 'You must be logged in to use the admin API.')
            );
        }
    }

    private function checkValidCsrfToken(HTTPRequest $request): void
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
