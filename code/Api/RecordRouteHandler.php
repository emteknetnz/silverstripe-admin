<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\Api\Forms\ServedSchemaFactory;
use SilverStripe\Admin\Api\Records\ClassChanger;
use SilverStripe\Admin\Api\Records\HierarchyResolver;
use SilverStripe\Admin\Api\Records\ListBatch;
use SilverStripe\Admin\Api\Records\OptionsResolver;
use SilverStripe\Admin\Api\Records\PositionWriter;
use SilverStripe\Admin\Api\Records\RecordLister;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Admin\Api\Records\RecordResolver;
use SilverStripe\Admin\Api\Records\RecordWriter;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Security;

/**
 * The record routes of the API: read, list, create, update, delete, the list batch, the hierarchy and the schema.
 */
class RecordRouteHandler
{
    use Injectable;

    private ApiController $controller;

    public function __construct(ApiController $controller)
    {
        $this->controller = $controller;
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
        return $this->controller->createJsonResponse(200, $data)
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
            $body = OptionsResolver::singleton()->list($request, $this->controller, $module, $resource, Security::getCurrentUser());
            return $this->controller->createJsonResponse(200, $body)->addHeader('Cache-Control', 'no-store');
        }
        $entry = RecordResolver::singleton()->resolveCollection($request, $module, $resource);
        $body = RecordLister::create()->list($request, $entry, Security::getCurrentUser());
        return $this->controller->createJsonResponse(200, $body)->addHeader('Cache-Control', 'private');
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
        $this->controller->checkSudoMode($request, $context->getRecord());
        $this->controller->checkIfMatch($request, $context);
        $this->patchRecord($context, $this->controller->parseJsonBody($request));
        return $this->controller->createWrittenResponse(200, $context);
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
            HierarchyResolver::singleton()->checkNoPositionKey($entry, $data);
        }
        $sortKey = $entry->getExplicitSort();
        $position = null;
        if ($sortKey !== null && $entry->getGroupField() !== null && array_key_exists($sortKey, $data)) {
            $position = PositionWriter::singleton()->parsePosition($data[$sortKey], $sortKey);
            unset($data[$sortKey]);
        }
        $form = ServedFormFactory::singleton()->createForm($context, $this->controller);
        if (ClassChanger::singleton()->isClassChange($context, $form, $data)) {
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
        $this->controller->checkSudoMode($request, DataObject::singleton($entry->getClassName()));
        $batch = ListBatch::singleton();
        $answer = $batch->run($this->controller, $entry, $batch->parseItems($this->controller->parseJsonBody($request)), Security::getCurrentUser());
        return $this->controller->createJsonResponse(200, $answer)->addHeader('Cache-Control', 'no-store');
    }

    public function createRecord(HTTPRequest $request): HTTPResponse
    {
        if (str_contains((string) $request->latestParam('Resource'), ':')) {
            return OperationRouteHandler::create($this->controller)->runCollectionOperation($request);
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
        $data = RecordRepresenter::singleton()->representWritten($context);
        return $this->controller->createJsonResponse(201, $data)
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
            throw $this->controller->createNotFound();
        }
        return $this->controller->createTypesResponse(HierarchyResolver::singleton()->listTypes($entry, $member, $parent));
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
        return $this->controller->createJsonResponse(200, $body)->addHeader('Cache-Control', 'private');
    }

    private function resolveHierarchyParent(HTTPRequest $request): ApiContext
    {
        $parent = $this->controller->resolveRelationParent($request);
        return $parent->getEntry()->isHierarchy() ? $parent : throw $this->controller->createNotFound();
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
        $this->controller->checkSudoMode($request, $context->getRecord());
        $data = $this->controller->parseJsonBody($request);
        unset($data['ClassName']);
        if ($context->getEntry()->isHierarchy()) {
            HierarchyResolver::singleton()->checkNoGroupField($context->getEntry(), $data);
        }
        $form = ServedFormFactory::singleton()->createForm($context, $this->controller);
        RecordWriter::create()->write($context, $form, $data);
        $record = $context->getRecord();
        return $this->controller->createWrittenResponse(201, $context)
            ->addHeader('Location', $context->getEntry()->getRecordLink($record));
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
        $this->controller->checkSudoMode($request, $context->getRecord());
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
        $hasParent = is_array($query) && array_key_exists('parent', $query);
        $context = RecordResolver::singleton()->resolveNew(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            is_array($query) && is_string($query['class'] ?? null) ? $query['class'] : null,
            $hasParent ? $this->findNewParent($request, $query['parent']) : null
        );
        return $this->createSchemaResponse($context);
    }

    /**
     * The record that `context[parent]` of a new schema names, or null for the root.
     *
     * @throws ApiException 400 for a bad value or a resource that is not a hierarchy, 404 for a hidden parent
     */
    private function findNewParent(HTTPRequest $request, mixed $id): ?DataObject
    {
        $resolver = RecordResolver::singleton();
        $entry = $resolver->resolveCollection(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            false
        );
        if (!$entry->isHierarchy() || !is_string($id) || !ctype_digit($id)) {
            throw new ApiException(
                400,
                'invalid_filter',
                _t(__CLASS__ . '.INVALID_PARENT', 'The parent is not valid for this resource.')
            );
        }
        return $id === '0' ? null : $resolver->findRecord($entry, Security::getCurrentUser(), $id);
    }

    private function createSchemaResponse(ApiContext $context): HTTPResponse
    {
        $form = ServedFormFactory::singleton()->createForm($context, $this->controller);
        $answer = ServedSchemaFactory::singleton()->createSchema($form, $context);
        $response = $this->controller->createJsonResponse(200, $answer)->addHeader('Cache-Control', 'no-store');
        return isset($answer['etag']) ? $response->addHeader('ETag', $answer['etag']) : $response;
    }
}
