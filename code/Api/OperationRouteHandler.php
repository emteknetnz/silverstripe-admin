<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\Api\Operations\OperationBatch;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\Operations\OperationRunner;
use SilverStripe\Admin\Api\Records\RecordResolver;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Security;

/**
 * The routes of the single, batch and collection operations.
 */
class OperationRouteHandler
{
    use Injectable;

    private ApiController $controller;

    public function __construct(ApiController $controller)
    {
        $this->controller = $controller;
    }

    /**
     * POST /<resource>/<id>:<operation>
     */
    public function runRecordOperation(HTTPRequest $request): HTTPResponse
    {
        $parts = explode(':', (string) $request->latestParam('ID'), 2);
        if (count($parts) !== 2) {
            throw $this->controller->createNotFound();
        }
        [$id, $name] = $parts;
        $context = RecordResolver::singleton()->resolveRecord(
            $request,
            (string) $request->latestParam('Module'),
            (string) $request->latestParam('Resource'),
            $id
        );
        $registry = OperationRegistry::singleton();
        $definition = $registry->findRecordOperation($name, $context->getRecord()::class);
        if (!$definition) {
            throw $registry->isDeclared($name)
                ? $this->createOperationNotAvailable()
                : $this->controller->createNotFound();
        }
        $runner = OperationRunner::singleton();
        $runner->checkRecordAllowed($definition, $context);
        $this->controller->checkSudoMode($request, $context->getRecord());
        $this->controller->checkIfMatch($request, $context);
        $result = $runner->runRecordOperation($definition, $context, $this->controller->parseJsonBody($request));
        return $this->createOperationResponse($result);
    }

    /**
     * POST /<resource>:<operation>
     */
    public function runCollectionOperation(HTTPRequest $request): HTTPResponse
    {
        [$resource, $name] = explode(':', (string) $request->latestParam('Resource'), 2);
        $resolver = RecordResolver::singleton();
        $entry = $resolver->resolveCollection($request, (string) $request->latestParam('Module'), $resource, false);
        $member = Security::getCurrentUser();
        $definition = $name === 'export' ? null : OperationRegistry::singleton()->findCollectionOperation($name, $entry->getClassName());
        // An operation with a permission code needs that code, not the view of the collection
        if (!$definition?->getPermission()) {
            $resolver->checkCollectionView($entry, $member);
        }
        if ($name === 'export') {
            return $this->runExport($request, $entry);
        }
        if (!$definition) {
            return $this->runBatchOperation($request, $entry, $name);
        }
        OperationRunner::singleton()->checkCollectionAllowed($definition, $entry, $member);
        $this->controller->checkSudoMode($request, DataObject::singleton($entry->getClassName()));
        return $this->controller->createJsonResponse(
            200,
            OperationRunner::singleton()->runCollectionOperation($entry, $definition, $this->controller->parseJsonBody($request), $member)
        );
    }

    /**
     * POST /<resource>:export, the CSV file of the list. It writes nothing, so it needs no sudo mode.
     */
    private function runExport(HTTPRequest $request, ServedClass $entry): HTTPResponse
    {
        if ($entry->isSingleton()) {
            throw $this->controller->createNotFound();
        }
        return ListExporter::singleton()->createResponse(
            $entry,
            $this->controller->parseJsonBody($request, true),
            Security::getCurrentUser()
        );
    }

    /**
     * POST /<resource>:<operation> with {"ids": [...]}: a record operation on each record
     */
    private function runBatchOperation(HTTPRequest $request, ServedClass $entry, string $name): HTTPResponse
    {
        if ($entry->isSingleton() || !$this->isBatchOperationOfResource($name, $entry)) {
            throw $this->controller->createNotFound();
        }
        $this->controller->checkSudoMode($request, DataObject::singleton($entry->getClassName()));
        $batch = OperationBatch::singleton();
        [$ids, $data] = $batch->parseBody($this->controller->parseJsonBody($request));
        $answer = $batch->run(
            $entry,
            $name,
            $ids,
            $data,
            Security::getCurrentUser(),
            fn (DataObject $record) => $this->controller->checkSudoMode($request, $record)
        );
        return $this->controller->createJsonResponse(200, $answer)->addHeader('Cache-Control', 'no-store');
    }

    private function isBatchOperationOfResource(string $name, ServedClass $entry): bool
    {
        foreach (OperationRegistry::singleton()->findForResource($entry->getClassName(), false) as $definition) {
            if ($definition->getName() === $name) {
                return $definition->isBatchable();
            }
        }
        return false;
    }

    /**
     * The array a record operation returns is the whole 200 body, with the ETag when it is a record representation.
     *
     * @param array<string, mixed> $result
     */
    private function createOperationResponse(array $result): HTTPResponse
    {
        $response = $this->controller->createJsonResponse(200, $result)->addHeader('Cache-Control', 'no-store');
        $etag = $result['meta']['etag'] ?? null;
        return is_string($etag) ? $response->addHeader('ETag', $etag) : $response;
    }

    private function createOperationNotAvailable(): ApiException
    {
        return new ApiException(
            422,
            'operation_not_available',
            _t(__CLASS__ . '.OPERATION_NOT_AVAILABLE', 'The action does not apply to this record.')
        );
    }
}
