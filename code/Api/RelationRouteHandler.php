<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\Api\Records\PositionWriter;
use SilverStripe\Admin\Api\Records\RecordLister;
use SilverStripe\Admin\Api\Records\RecordResolver;
use SilverStripe\Admin\Api\Records\RecordWriter;
use SilverStripe\Admin\Api\Relations\RelationBatch;
use SilverStripe\Admin\Api\Relations\RelationResolver;
use SilverStripe\Admin\Api\Relations\RelationWriter;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\ManyManyList;
use SilverStripe\ORM\ManyManyThroughList;
use SilverStripe\Security\Security;

/**
 * The routes of the relations and sub-resources of a record.
 */
class RelationRouteHandler
{
    use Injectable;

    private ApiController $controller;

    public function __construct(ApiController $controller)
    {
        $this->controller = $controller;
    }

    /**
     * GET /<resource>/<id>/<name>: a sub-resource list, which wins over a relation of the same segment, or a relation list
     */
    public function listRelation(HTTPRequest $request): HTTPResponse
    {
        $parent = $this->controller->resolveRelationParent($request);
        $segment = (string) $request->latestParam('Relation');
        $subResource = ModuleRouteRegistry::singleton()->getSubResources()[$segment] ?? null;
        if ($subResource) {
            $handler = isset($subResource['list']) ? Injector::inst()->get($subResource['list']) : null;
            if (!$handler || !$handler->appliesTo($parent->getRecord())) {
                throw $this->controller->createNotFound();
            }
            return $this->controller->createJsonResponse(200, $handler->listSubResource($request, $parent, $this->controller))
                ->addHeader('Cache-Control', 'private');
        }
        [$name, $kind, , $childEntry] = $this->findRelation($parent, $segment);
        $member = $parent->getMember();
        $writer = RelationWriter::singleton();
        $writer->checkOffered($parent, $name, false);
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
        return $this->controller->createJsonResponse(200, $body)->addHeader('Cache-Control', 'private');
    }

    /**
     * GET /<resource>/<id>/<name>/<item>: the item of a sub-resource that has an item handler
     */
    public function readSubResource(HTTPRequest $request): HTTPResponse
    {
        $parent = $this->controller->resolveRelationParent($request);
        $subResource = ModuleRouteRegistry::singleton()->getSubResources()[(string) $request->latestParam('Relation')] ?? null;
        $handler = isset($subResource['item']) ? Injector::inst()->get($subResource['item']) : null;
        if (!$handler || !$handler->appliesTo($parent->getRecord())) {
            throw $this->controller->createNotFound();
        }
        return $this->controller->createJsonResponse(200, $handler->readSubResource($request, $parent, (string) $request->latestParam('Child'), $this->controller))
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
            if (!$childEntry->getPermissionSource($child)?->canEdit($member)) {
                throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_EDIT', 'You cannot edit this record.'));
            }
            $this->controller->checkSudoMode($request, $child);
        }
        $this->controller->checkIfMatch($request, $parent);
        $writer = RelationWriter::singleton();
        $list = $writer->createList($parent->getRecord(), $kind, $name);
        $values = $writer->parseJoin($this->controller->parseJsonBody($request, true), $writer->findJoinFields($list));
        RecordWriter::create()->inTransaction(function () use ($writer, $list, $child, $values) {
            $guard = LiveTableGuard::singleton();
            $liveBefore = $guard->snapshot($child);
            $writer->link($list, $child, $values);
            $guard->checkUnchanged($child, $liveBefore);
        });
        return HTTPResponse::create('', 204);
    }

    /**
     * GET /<resource>/<id>/<relation>/types: the classes a child of the relation may have
     */
    public function listChildTypes(HTTPRequest $request): HTTPResponse
    {
        $parent = $this->controller->resolveRelationParent($request);
        [$name, , , $childEntry] = $this->findRelation($parent, (string) $request->latestParam('Relation'));
        return $this->controller->createTypesResponse(RelationResolver::singleton()->listChildTypes($parent, $name, $childEntry));
    }



    /**
     * POST /<resource>/<id>/<name>: the upload of a sub-resource, which wins over a relation of the same segment, or
     * a new child below the parent, linked to a many_many
     */
    public function createChild(HTTPRequest $request): HTTPResponse
    {
        $subResource = ModuleRouteRegistry::singleton()->getSubResources()[(string) $request->latestParam('Relation')] ?? null;
        if (isset($subResource['upload'])) {
            return $this->uploadSubResource($request, Injector::inst()->get($subResource['upload']));
        }
        [$parent, $name, $kind, , $childEntry] = $this->resolveRelationWrite($request);
        $this->controller->checkIfMatch($request, $parent);
        $sent = json_decode((string) $request->getBody(), true);
        $class = is_array($sent) && is_string($sent['ClassName'] ?? null) ? $sent['ClassName'] : null;
        $writer = RelationWriter::singleton();
        $writer->checkNoForeignKey($parent->getRecord(), $name, is_array($sent) ? $sent : []);
        $record = $writer->createChild($parent, $name, $childEntry, $class);
        $this->controller->checkSudoMode($request, $record);
        $data = $this->controller->parseJsonBody($request);
        unset($data['ClassName']);
        $context = ApiContext::create($parent->getMember(), $childEntry, $record, false);
        $form = ServedFormFactory::singleton()->createForm($context, $this->controller);
        RecordWriter::create()->inTransaction(function () use ($writer, $parent, $name, $kind, $context, $form, $data, $record) {
            RecordWriter::create()->write($context, $form, $data);
            if ($kind === 'many_many') {
                $writer->link($writer->createList($parent->getRecord(), $kind, $name), $record, []);
            }
        });
        return $this->controller->createWrittenResponse(201, $context)
            ->addHeader('Location', $childEntry->getRecordLink($record));
    }

    private function uploadSubResource(HTTPRequest $request, SubResourceUploadHandler $handler): HTTPResponse
    {
        $parent = $this->controller->resolveRelationParent($request);
        if (!$handler->appliesTo($parent->getRecord())) {
            throw $this->controller->createNotFound();
        }
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        if (!Sabotage::isOn('upload-skips-edit-check') && !$parent->canEdit()) {
            throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_EDIT', 'You cannot edit this record.'));
        }
        $this->controller->checkSudoMode($request, $parent->getRecord());
        return $this->controller->createJsonResponse(200, $handler->uploadSubResource($request, $parent))
            ->addHeader('Cache-Control', 'no-store');
    }

    /**
     * PATCH /<resource>/<id>/<relation>: several children in one request
     */
    public function batchRelation(HTTPRequest $request): HTTPResponse
    {
        [$parent, $name, $kind, $childClass, $childEntry] = $this->resolveRelationWrite($request);
        $this->controller->checkIfMatch($request, $parent);
        $batch = RelationBatch::singleton();
        $items = $batch->parseItems($this->controller->parseJsonBody($request));
        $answer = $kind === 'has_many'
            ? $batch->writeRows($this->controller, $parent, $name, $childEntry, $childClass, $items, fn (DataObject $row) => $this->controller->checkSudoMode($request, $row))
            : $batch->writeJoins($parent, $kind, $name, $childEntry, $items);
        return $this->controller->createJsonResponse(200, ['items' => $answer])->addHeader('Cache-Control', 'no-store');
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
            throw $this->controller->createNotFound();
        }
        if (!$list instanceof ManyManyList && !$list instanceof ManyManyThroughList) {
            throw $this->controller->createNotFound();
        }
        $this->controller->checkIfMatch($request, $parent);
        $fields = $writer->findJoinFields($list);
        $data = $this->controller->parseJsonBody($request);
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
        return $this->controller->createJsonResponse(200, $writer->representLinked($parent, $kind, $name, $childEntry, (string) $child->ID))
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
            throw $this->controller->createNotFound();
        }
        $childContext = ApiContext::create($parent->getMember(), $childEntry, $child, false);
        if ($kind === 'has_many') {
            if (!$childContext->canDelete()) {
                throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_DELETE', 'You cannot delete this record.'));
            }
            $this->controller->checkSudoMode($request, $child);
        }
        $this->controller->checkIfMatch($request, $parent);
        if ($kind === 'has_many') {
            RecordWriter::create()->delete($childContext);
        } else {
            RecordWriter::create()->inTransaction(fn () => $list->removeByID($child->ID));
        }
        return HTTPResponse::create('', 204);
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
        return $found ?? throw $this->controller->createNotFound();
    }

    /**
     * The parent and relation of a write, after the access checks and before the child is read: the parent's form
     * offers the relation and the user can edit the parent, and sudo mode is active.
     *
     * @return array{ApiContext, string, string, string, ServedClass}
     */
    private function resolveRelationWrite(HTTPRequest $request): array
    {
        $parent = $this->controller->resolveRelationParent($request);
        [$name, $kind, $childClass, $childEntry] = $this->findRelation($parent, (string) $request->latestParam('Relation'));
        RelationWriter::singleton()->checkOffered($parent, $name, true);
        $this->controller->checkSudoMode($request, $parent->getRecord());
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
        return $child instanceof $childClass ? $child : throw $this->controller->createNotFound();
    }
}
