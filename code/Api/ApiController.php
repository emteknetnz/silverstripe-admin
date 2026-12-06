<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\AdminController;
use SilverStripe\Admin\AdminRootController;
use SilverStripe\AssetAdmin\Api\UsageHandler;
use SilverStripe\CMS\Api\AnchorsHandler;
use SilverStripe\Control\Controller;
use SilverStripe\Control\Director;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Control\HTTPResponse_Exception;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Manifest\VersionProvider;
use SilverStripe\Forms\HTMLEditor\HTMLEditorConfig;
use SilverStripe\Reports\Api\ReportHandler;
use SilverStripe\ORM\DataObject;
use SilverStripe\SessionManager\Api\LoginSessionHandler;
use SilverStripe\Security\Security;
use SilverStripe\Security\SecurityToken;
use SilverStripe\VersionedAdmin\Api\VersionReader;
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
        'GET reports/reports/$Name!/rows' => 'listReportRows',
        'GET reports/reports/$Name!' => 'getReport',
        'POST reports/reports/$Name!' => 'exportReport',
        'GET reports/reports' => 'listReports',
        'GET session-manager/login-sessions' => 'listLoginSessions',
        'DELETE session-manager/login-sessions/$ID!' => 'removeLoginSession',
        'GET $Module!/$Resource!/new/schema' => 'getNewSchema',
        'GET $Module!/$Resource!/$ID!/schema' => 'getSchema',
        'GET $Module!/$Resource!/$ID!/children' => 'getChildren',
        'GET $Module!/$Resource!/$ID!/versions/$Version!' => 'getVersion',
        'GET $Module!/$Resource!/$ID!/versions' => 'getVersions',
        'GET $Module!/$Resource!/$ID!/usage' => 'getUsage',
        'GET $Module!/$Resource!/$ID!/anchors' => 'getAnchors',
        'GET $Module!/$Resource!/schema' => 'getSchema',
        'GET $Module!/$Resource!/$ID!' => 'getRecord',
        'PATCH $Module!/$Resource!/$ID!' => 'updateRecord',
        'PATCH $Module!/$Resource!' => 'updateRecord',
        'POST $Module!/$Resource!/$ID!' => 'runAction',
        'POST $Module!/$Resource!' => 'createRecord',
        'GET $Module!/$Resource!' => 'listRecords',
    ];

    private static array $allowed_actions = [
        'getRoot' => true,
        'getMenu' => true,
        'getFormSchema' => true,
        'validateForm' => true,
        'getAnchors' => true,
        'getSchema' => true,
        'getRecord' => true,
        'updateRecord' => true,
        'createRecord' => true,
        'getNewSchema' => true,
        'getChildren' => true,
        'getVersions' => true,
        'getVersion' => true,
        'getUsage' => true,
        'runAction' => true,
        'listRecords' => true,
        'listReports' => true,
        'listReportRows' => true,
        'getReport' => true,
        'exportReport' => true,
        'listLoginSessions' => true,
        'removeLoginSession' => true,
    ];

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

    public function getAnchors(HTTPRequest $request): HTTPResponse
    {
        $body = AnchorsHandler::singleton()->list($this->resolveContext($request));
        return $this->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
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

    public function listReports(): HTTPResponse
    {
        return $this->jsonSuccess(200, ReportHandler::singleton()->list())->addHeader('Cache-Control', 'private');
    }

    public function getReport(HTTPRequest $request): HTTPResponse
    {
        $body = ReportHandler::singleton()->read((string) $request->latestParam('Name'), $this);
        return $this->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
    }

    public function listReportRows(HTTPRequest $request): HTTPResponse
    {
        $body = ReportHandler::singleton()->listRows($request, (string) $request->latestParam('Name'));
        return $this->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
    }

    /**
     * The one answer that is a file instead of JSON. The URL segment is <name>:export.
     */
    public function exportReport(HTTPRequest $request): HTTPResponse
    {
        [$name, $action] = array_pad(explode(':', (string) $request->latestParam('Name'), 2), 2, '');
        if ($action !== 'export') {
            throw RecordResolver::singleton()->createNotFound();
        }
        [$fileName, $csv] = ReportHandler::singleton()->createExport($this->parseJsonBody($request, true), $name);
        return $this->getResponse()
            ->addHeader('Content-Type', 'text/csv; charset=utf-8')
            ->addHeader('Content-Disposition', 'attachment; filename="' . $fileName . '"')
            ->addHeader('Cache-Control', 'private')
            ->setBody($csv);
    }

    public function listLoginSessions(HTTPRequest $request): HTTPResponse
    {
        return $this->jsonSuccess(200, LoginSessionHandler::singleton()->list($request))->addHeader('Cache-Control', 'private');
    }

    public function removeLoginSession(HTTPRequest $request): HTTPResponse
    {
        LoginSessionHandler::singleton()->remove((string) $request->latestParam('ID'));
        return $this->jsonSuccess(204);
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

    public function getVersions(HTTPRequest $request): HTTPResponse
    {
        $body = VersionHistory::singleton()->list($request, $this->resolveContext($request));
        return $this->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
    }

    public function getVersion(HTTPRequest $request): HTTPResponse
    {
        // The history code lives in versioned-admin, which admin now requires (see 09-history.md)
        $reader = VersionReader::singleton();
        $body = $reader->read($request, $this->resolveContext($request), $this);
        return $this->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
    }

    public function getUsage(HTTPRequest $request): HTTPResponse
    {
        $body = UsageHandler::singleton()->list($this->resolveContext($request));
        return $this->jsonSuccess(200, $body)->addHeader('Cache-Control', 'private');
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

    private function parseJsonBody(HTTPRequest $request, bool $isEmptyAllowed = false): array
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
