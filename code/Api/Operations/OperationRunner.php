<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Operations;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\LiveTableGuard;
use SilverStripe\Admin\Api\Records\RecordWriter;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use SilverStripe\Security\Permission;

/**
 * Checks and runs an operation, each in the one transaction that every write has.
 */
class OperationRunner
{
    use Injectable;

    /**
     * Runs the can*() method of a record operation and then its declared fields, before anything changes.
     *
     * @param string[]|null $writableKeys The writable keys of the form of the operation's variant when the caller has
     * them, else the record is asked
     * @throws ApiException 403, with the field when the record's form does not offer a declared field as writable
     */
    public function checkRecordAllowed(OperationDefinition $definition, ApiContext $context, ?array $writableKeys = null): void
    {
        if (!$this->isAllowed($context->getEntry(), $definition, $context->getRecord(), $context->getMember())) {
            throw $this->createForbidden();
        }
        $declared = $definition->getFields();
        if (!$declared) {
            return;
        }
        $writableKeys ??= $context->getRecord()->getApiWritableFields($context->getMember(), $definition->getVariant(), true);
        foreach ($declared as $field) {
            if (!in_array($field, $writableKeys, true)) {
                throw $this->createForbidden($field);
            }
        }
    }

    /**
     * Runs the can*() method of a collection operation on a singleton of the resource's class, or checks its permission
     * code when it declares one.
     *
     * @throws ApiException 403
     */
    public function checkCollectionAllowed(OperationDefinition $definition, ServedClass $entry, Member $member): void
    {
        $permission = $definition->getPermission();
        if ($permission !== null) {
            if (!Permission::checkMember($member, $permission)) {
                throw $this->createForbidden();
            }
            return;
        }
        if (!$this->isAllowed($entry, $definition, DataObject::singleton($entry->getClassName()), $member)) {
            throw $this->createForbidden();
        }
    }

    /**
     * Whether the member passes the can*() method of the operation on the record. It is also the flag in meta.can.
     * A record with an owner source asks the canEdit() of its owner whatever method the operation declares.
     */
    public function isAllowed(ServedClass $entry, OperationDefinition $definition, DataObject $record, Member $member): bool
    {
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        if (Sabotage::isOn('operation-skips-can')) {
            return true;
        }
        $source = $entry->getPermissionSource($record);
        if ($source === null) {
            return false;
        }
        $isAllowed = (bool) ($source === $record ? $record->{$definition->getCan()}($member) : $source->canEdit($member));
        if (!$isAllowed) {
            return false;
        }
        $handler = $definition->getHandler();
        return !is_a($handler, RecordOperationGuard::class, true)
            || Injector::inst()->get($handler)->appliesTo($record, $member);
    }

    /**
     * @param array<string, mixed> $data The decoded JSON object
     * @return array<string, mixed> What the handler returned
     */
    public function runRecordOperation(OperationDefinition $definition, ApiContext $context, array $data): array
    {
        $record = $context->getRecord();
        return RecordWriter::create()->inTransaction(function () use ($definition, $context, $record, $data) {
            $guard = LiveTableGuard::singleton();
            $liveBefore = $definition->isWritingLive() ? [] : $guard->snapshot($record);
            $result = Injector::inst()->get($definition->getHandler())->handle($context, $data);
            if (!$definition->isWritingLive()) {
                $guard->checkUnchanged($record, $liveBefore);
            }
            return $result;
        });
    }

    /**
     * @param array<string, mixed> $data The decoded JSON object
     * @return array<string, mixed> What the handler returned
     */
    public function runCollectionOperation(ServedClass $entry, OperationDefinition $definition, array $data, Member $member): array
    {
        return RecordWriter::create()->inTransaction(
            fn () => Injector::inst()->get($definition->getHandler())->handle($entry, $definition, $data, $member)
        );
    }

    private function createForbidden(?string $field = null): ApiException
    {
        return new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN', 'You cannot run this action.'), $field);
    }
}
