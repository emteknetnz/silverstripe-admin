<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;
use SilverStripe\Versioned\Versioned;

/**
 * Turns the URL of a record route into an ApiContext, or throws the 400, 401, 403 or 404 envelope.
 */
class RecordResolver
{
    use Injectable;

    /**
     * @return bool Whether the value is a positive whole number, as an int or a string of digits
     */
    public static function isID(mixed $id): bool
    {
        return (is_int($id) && $id >= 1) || (is_string($id) && preg_match('/^[1-9][0-9]*$/', $id) === 1);
    }

    /**
     * @param string $id The raw URL segment, '' for the address of a singleton
     * @throws ApiException
     */
    public function resolveRecord(HTTPRequest $request, string $module, string $resource, string $id): ApiContext
    {
        $member = Security::getCurrentUser();
        if (!$member) {
            throw new ApiException(
                401,
                'unauthenticated',
                _t(__CLASS__ . '.UNAUTHENTICATED', 'You must be logged in to use the admin API.')
            );
        }
        $isLive = $this->forceStage($request);
        $entry = ResourceRegistry::singleton()->findByAddress($module, $resource);
        if (!$entry || $entry->isContextOnly()) {
            throw $this->createNotFound();
        }
        $record = $this->findRecord($entry, $member, $id);
        Probe::addToSummary('class', $record::class);
        return ApiContext::create($member, $entry, $record, $isLive, $this->readVariant($request, $entry));
    }

    /**
     * The entry of a list address, for the user who may view its collection. A collection operation that declares a
     * permission code passes false and leaves the check to that code.
     *
     * @throws ApiException
     */
    public function resolveCollection(HTTPRequest $request, string $module, string $resource, bool $checkView = true): ServedClass
    {
        $member = Security::getCurrentUser();
        if (!$member) {
            throw new ApiException(
                401,
                'unauthenticated',
                _t(__CLASS__ . '.UNAUTHENTICATED', 'You must be logged in to use the admin API.')
            );
        }
        $this->forceStage($request);
        $entry = ResourceRegistry::singleton()->findByAddress($module, $resource);
        if (!$entry || $entry->isContextOnly()) {
            throw $this->createNotFound();
        }
        if ($checkView) {
            $this->checkCollectionView($entry, $member);
        }
        Probe::addToSummary('class', $entry->getClassName());
        return $entry;
    }

    /**
     * @throws ApiException 403 when the member may not view the collection
     */
    public function checkCollectionView(ServedClass $entry, Member $member): void
    {
        if (!$entry->canViewCollection($member)) {
            throw $this->createForbidden();
        }
    }

    /**
     * The context of a new record, for the form of a create. A class is named when the entry has several creatable classes.
     * A hierarchy entry always needs the class, and its new record is below the parent, or at the root with no parent.
     *
     * @throws ApiException
     */
    public function resolveNew(HTTPRequest $request, string $module, string $resource, ?string $class, ?DataObject $parent = null): ApiContext
    {
        $member = Security::getCurrentUser();
        if (!$member) {
            throw new ApiException(
                401,
                'unauthenticated',
                _t(__CLASS__ . '.UNAUTHENTICATED', 'You must be logged in to use the admin API.')
            );
        }
        $isLive = $this->forceStage($request);
        $entry = ResourceRegistry::singleton()->findByAddress($module, $resource);
        // A singleton has no create
        if (!$entry || $entry->isContextOnly() || $entry->isSingleton()) {
            throw $this->createNotFound();
        }
        // With a parent only HierarchyResolver asks canCreate(), because it passes the parent
        if ($parent ? !$entry->hasPermission($member) : !$entry->canCreate($member)) {
            throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_CREATE', 'You cannot create this record.'));
        }
        $record = $entry->isHierarchy()
            ? HierarchyResolver::singleton()->createNewRecord($entry, $member, $parent, $class)
            : $this->createNewRecord($entry, $class);
        Probe::addToSummary('class', $record::class);
        return ApiContext::create($member, $entry, $record, $isLive, $this->readVariant($request, $entry));
    }

    /**
     * The record at an address of an entry, for the member who may view it, by the rules of the record route.
     *
     * @param string $id The raw URL segment, '' for the address of a singleton
     * @throws ApiException 404, or 403 for a singleton
     */
    public function findRecord(ServedClass $entry, Member $member, string $id): DataObject
    {
        $hasSectionCode = $entry->hasPermission($member);
        return $entry->isSingleton()
            ? $this->resolveSingleton($entry, $member, $id, $hasSectionCode)
            : $this->resolveItem($entry, $member, $id, $hasSectionCode);
    }

    /**
     * An unsaved record of the class that a create names. A class is named when the entry has several creatable classes.
     *
     * @throws ApiException 422 when the class is missing, not served or not creatable
     */
    public function createNewRecord(ServedClass $entry, ?string $class): DataObject
    {
        $creatable = $entry->getCreatableClassNames();
        if ($class === null || $class === '') {
            if (count($creatable) !== 1) {
                throw new ApiException(
                    422,
                    'class_not_served',
                    _t(__CLASS__ . '.CLASS_REQUIRED', 'The class must be named, because there is more than one.'),
                    'ClassName'
                );
            }
            $class = $creatable[0];
        } elseif (!$entry->isServedClassName($class)) {
            throw new ApiException(
                422,
                'class_not_served',
                _t(__CLASS__ . '.CLASS_NOT_SERVED', 'The class is not served by this resource.'),
                'ClassName'
            );
        } elseif (!in_array($class, $creatable, true)) {
            throw new ApiException(
                422,
                'class_not_allowed',
                _t(__CLASS__ . '.CLASS_NOT_ALLOWED', 'The class cannot be created.'),
                'ClassName'
            );
        }
        /** @var class-string<DataObject> $class */
        $record = $class::create();
        // The defaults a CMS 6 controller gave a new record, such as the title of a new page
        $record->extend('populateApiDefaults');
        return $record;
    }

    /**
     * A singleton has no ID in any address, so an ID is 404. The address always exists, so a refused view is 403.
     */
    private function resolveSingleton(ServedClass $entry, Member $member, string $id, bool $hasSectionCode): DataObject
    {
        if ($id !== '') {
            throw $this->createNotFound();
        }
        if (!$hasSectionCode) {
            throw $this->createForbidden();
        }
        $record = $entry->getSingletonRecord();
        if (!$record->canView($member)) {
            throw $this->createForbidden();
        }
        return $record;
    }

    private function resolveItem(ServedClass $entry, Member $member, string $id, bool $hasSectionCode): DataObject
    {
        // A leading zero is refused so one record has one address
        if (!$hasSectionCode || !preg_match('/^[1-9][0-9]*$/', $id)) {
            throw $this->createNotFound();
        }
        $record = DataObject::get($entry->getClassName())->byID($id);
        if (!$record || !$entry->isServedClassName($record->ClassName)) {
            throw $this->createNotFound();
        }
        $source = $entry->getPermissionSource($record);
        // A record without an owner is not viewable
        if ($source === null) {
            throw $this->createNotFound();
        }
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        if (!Sabotage::isOn('resolver-skips-canview') && !$source->canView($member)) {
            throw $this->createNotFound();
        }
        return $record;
    }

    private function readVariant(HTTPRequest $request, ServedClass $entry): string
    {
        return $this->parseVariant($request->getVar('variant'), $entry);
    }

    /**
     * @throws ApiException 400 when the variant is not one of the entry's
     */
    public function parseVariant(mixed $variant, ServedClass $entry): string
    {
        if ($variant === null || $variant === '') {
            return '';
        }
        if (!is_string($variant) || !$entry->getVariant($variant)) {
            throw new ApiException(
                400,
                'invalid_variant',
                _t(__CLASS__ . '.INVALID_VARIANT', 'The variant does not exist.')
            );
        }
        return $variant;
    }

    private function createNotFound(): ApiException
    {
        return new ApiException(404, 'not_found', _t(__CLASS__ . '.NOT_FOUND', 'The resource does not exist.'));
    }

    private function createForbidden(): ApiException
    {
        return new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN', 'You cannot view this record.'));
    }

    /**
     * Middleware, the session and AdminController::init() may all have set a reading mode, so set it on every request.
     */
    public function forceStage(HTTPRequest $request): bool
    {
        $stage = $request->getVar('stage');
        if ($stage === null || (is_string($stage) && strcasecmp($stage, Versioned::DRAFT) === 0)) {
            $isLive = false;
        } elseif (is_string($stage) && strcasecmp($stage, Versioned::LIVE) === 0) {
            $isLive = true;
        } else {
            throw $this->createInvalidStage(_t(__CLASS__ . '.INVALID_STAGE', 'The stage must be Stage or Live.'));
        }
        if ($isLive && !in_array($request->httpMethod(), ['GET', 'HEAD'], true)) {
            throw $this->createInvalidStage(_t(__CLASS__ . '.WRITE_STAGE', 'A write accepts the draft stage only.'));
        }
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        if (!Sabotage::isOn('no-force-stage')) {
            Versioned::set_stage($isLive ? Versioned::LIVE : Versioned::DRAFT);
        }
        return $isLive;
    }

    private function createInvalidStage(string $message): ApiException
    {
        return new ApiException(400, 'invalid_stage', $message);
    }
}
