<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;
use SilverStripe\Versioned\Versioned;

/**
 * Turns the URL of a record route into an ApiContext, or throws the 400, 401 or 404 envelope.
 */
class RecordResolver
{
    use Injectable;

    /**
     * @param string|null $variant Overrides the variant query parameter, as a picker context names its own
     */
    public function resolveRecord(
        HTTPRequest $request,
        string $module,
        string $resource,
        string $id,
        ?string $variant = null
    ): ApiContext {
        $member = Security::getCurrentUser();
        if (!$member) {
            throw new ApiException(401, 'unauthenticated', 'You must be logged in to use the admin API.');
        }
        $isLive = $this->forceStage($request);
        $entry = ResourceRegistry::singleton()->findByAddress($module, $resource);
        if (!$entry || $entry->isContextOnly() || !$entry->hasPermission($member)) {
            throw $this->createNotFound();
        }
        if ($entry->isSingleton()) {
            $record = $this->resolveSingleton($entry, $member, $id);
        } else {
            $record = preg_match('/^[1-9][0-9]*$/', $id)
                ? DataObject::get($entry->getClassName())->filter($entry->getFilter())->byID($id)
                : null;
            if (!$record || !$entry->isServedClassName($record->ClassName) || !$record->canView($member)) {
                throw $this->createNotFound();
            }
        }
        return ApiContext::create(
            $member,
            $entry,
            $record,
            $this->readVariant($variant ?? $request->getVar('variant'), $entry),
            $isLive
        );
    }

    /**
     * A singleton has no ID in any address, so an ID is 404. The address always exists, so a refused view is 403.
     */
    private function resolveSingleton(ServedClass $entry, Member $member, string $id): DataObject
    {
        if ($id !== '') {
            throw $this->createNotFound();
        }
        $record = $entry->getSingletonRecord();
        if (!$record->canView($member)) {
            throw new ApiException(403, 'forbidden', 'You cannot view this record.');
        }
        return $record;
    }

    /**
     * A context only resource answers 404 unless the request carries a picker context.
     */
    public function resolveCollection(HTTPRequest $request, string $module, string $resource): ServedClass
    {
        $member = Security::getCurrentUser();
        if (!$member) {
            throw new ApiException(401, 'unauthenticated', 'You must be logged in to use the admin API.');
        }
        $this->forceStage($request);
        $entry = ResourceRegistry::singleton()->findByAddress($module, $resource);
        $hasContext = $request->getVar('context') !== null;
        if (!$entry || ($entry->isContextOnly() && !$hasContext)) {
            throw $this->createNotFound();
        }
        // A context request is held to the edit right on the context record instead
        if (!$entry->hasPermission($member) || (!$hasContext && !$entry->canViewCollection($member))) {
            throw new ApiException(403, 'forbidden', 'You cannot list this resource.');
        }
        return $entry;
    }

    /**
     * The context of a record that does not exist yet. The class is named by the caller because the entry serves several.
     * The section permission code is checked, not canView() on the collection, because Link::canView() on a blank link needs ADMIN.
     *
     * @throws ApiException 401, 403, 404, 400 for the live stage, 422 class_not_served or class_not_allowed
     */
    public function resolveNew(HTTPRequest $request, string $module, string $resource, mixed $className): ApiContext
    {
        $member = Security::getCurrentUser();
        if (!$member) {
            throw new ApiException(401, 'unauthenticated', 'You must be logged in to use the admin API.');
        }
        if ($this->forceStage($request)) {
            throw new ApiException(400, 'invalid_stage', 'A write accepts the draft stage only.');
        }
        $entry = ResourceRegistry::singleton()->findByAddress($module, $resource);
        if (!$entry || $entry->isContextOnly() || $entry->isSingleton()) {
            throw $this->createNotFound();
        }
        if (!$entry->hasPermission($member)) {
            throw new ApiException(403, 'forbidden', 'You cannot create in this resource.');
        }
        $creatable = $entry->getCreatableClasses();
        if ($className === null && !$entry->isHierarchy() && count($creatable) === 1) {
            $className = $creatable[0];
        }
        if (!is_string($className) || !class_exists($className) || !$entry->isServedClassName($className)) {
            throw new ApiException(422, 'class_not_served', 'The class is not served by this resource.');
        }
        if (!in_array(ClassInfo::class_name($className), $creatable, true)) {
            throw new ApiException(422, 'class_not_allowed', 'The class cannot be created.');
        }
        $record = $className::create();
        if (!$record->canCreate($member)) {
            throw new ApiException(403, 'forbidden', 'You cannot create this record.');
        }
        return ApiContext::create($member, $entry, $record, '', false);
    }

    public function createNotFound(): ApiException
    {
        return new ApiException(404, 'not_found', 'The resource does not exist.');
    }

    /**
     * Middleware, the session and AdminController::init() may all have set a reading mode, so set it here on every request.
     */
    private function forceStage(HTTPRequest $request): bool
    {
        $stage = $request->getVar('stage');
        if ($stage === null || (is_string($stage) && strcasecmp($stage, Versioned::DRAFT) === 0)) {
            $isLive = false;
        } elseif (is_string($stage) && strcasecmp($stage, Versioned::LIVE) === 0) {
            $isLive = true;
        } else {
            throw new ApiException(400, 'invalid_stage', 'The stage must be Stage or Live.');
        }
        Versioned::set_stage($isLive ? Versioned::LIVE : Versioned::DRAFT);
        return $isLive;
    }

    private function readVariant(mixed $variant, ServedClass $entry): string
    {
        if ($variant === null || $variant === '') {
            return '';
        }
        if (!is_string($variant) || !$entry->getVariant($variant)) {
            throw new ApiException(400, 'invalid_variant', 'The variant does not exist for this resource.');
        }
        return $variant;
    }
}
