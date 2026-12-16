<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPResponse;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * Checks and runs an action, each in the one transaction that every write has.
 */
class ActionRunner
{
    use Injectable;

    /**
     * Runs the can*() method of a record action and then its declared fields, before anything changes.
     *
     * @throws ApiException 403, with the field when the record's form does not offer a declared field as writable
     */
    public function assertRecordAllowed(ActionDefinition $definition, ApiContext $context): void
    {
        if (!$this->isAllowed($definition, $context->getRecord(), $context->getMember())) {
            throw $this->createForbidden();
        }
        $declared = $definition->getFields();
        if (!$declared) {
            return;
        }
        $writable = $context->getRecord()->getApiWritableFields($context->getMember(), $definition->getVariant(), true);
        foreach ($declared as $field) {
            if (!in_array($field, $writable, true)) {
                throw $this->createForbidden($field);
            }
        }
    }

    /**
     * Runs the can*() method of a collection action on a singleton of the resource's class.
     *
     * @throws ApiException 403
     */
    public function assertCollectionAllowed(ActionDefinition $definition, ServedClass $entry, Member $member): void
    {
        if (!$this->isAllowed($definition, DataObject::singleton($entry->getClassName()), $member)) {
            throw $this->createForbidden();
        }
    }

    /**
     * Whether the member passes the can*() method of the action on the record. It is also the flag in meta.can.
     */
    public function isAllowed(ActionDefinition $definition, DataObject $record, Member $member): bool
    {
        return (bool) $record->{$definition->getCan()}($member);
    }

    /**
     * @param array<string, mixed> $data The decoded JSON object
     * @return mixed What the handler returned
     */
    public function runRecordAction(ActionDefinition $definition, ApiContext $context, array $data): mixed
    {
        $record = $context->getRecord();
        return RecordWriter::create()->inTransaction(function () use ($definition, $context, $record, $data) {
            $guard = LiveTableGuard::singleton();
            $liveBefore = $definition->isWritingLive() ? [] : $guard->snapshot($record);
            $result = Injector::inst()->get($definition->getHandler())->handle($context, $data);
            if (!$definition->isWritingLive()) {
                $guard->assertUnchanged($record, $liveBefore);
            }
            return $result;
        });
    }

    /**
     * @param array<string, mixed> $data The decoded JSON object
     */
    public function runCollectionAction(ActionDefinition $definition, array $data, Member $member): HTTPResponse
    {
        return RecordWriter::create()->inTransaction(
            fn () => Injector::inst()->get($definition->getHandler())->handle($definition->toArray(), $data, $member)
        );
    }

    private function createForbidden(?string $field = null): ApiException
    {
        return new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN', 'You cannot run this action.'), $field);
    }
}
