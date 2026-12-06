<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Extensible;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\Form;
use SilverStripe\ORM\DB;
use Throwable;

/**
 * Writes the sent keys of a PATCH through the record's own form. The record's getApiWritableFields() decides what is writable.
 */
class RecordWriter
{
    use Extensible;
    use Injectable;

    private const NEVER_WRITABLE = ['ID', 'SecurityID', 'ClassName'];

    /**
     * @param array $data The decoded JSON object
     * @throws ApiException 422 for a refused key or a validation failure, nothing is written
     */
    public function write(ApiContext $context, Form $form, array $data): void
    {
        $names = array_map('strval', array_keys($data));
        $this->assertWritable($context, $names);
        OptionsResolver::singleton()->assertWithinCandidates($context, $form, $data);
        $record = $context->getRecord();
        $conn = DB::get_conn();
        // withTransaction() catches only Exception, so a PHP Error would leave the transaction open
        $conn->transactionStart();
        try {
            $form->loadDataFrom($data, Form::MERGE_DEFAULT, $names);
            $this->assertValid($form, $names);
            $form->saveInto($record, $names);
            $record->write();
            $this->extend('onAfterWriteInTransaction', $record, $names);
            $conn->transactionEnd();
        } catch (Throwable $e) {
            $conn->transactionRollback();
            throw $e;
        }
    }

    /**
     * Writability comes only from the record's getApiWritableFields(). A hierarchy entry also refuses its sort and group
     * keys in a PATCH, because a plain write skips the parent checks and the renumbering that its move action does.
     */
    private function assertWritable(ApiContext $context, array $names): void
    {
        $record = $context->getRecord();
        $entry = $context->getEntry();
        $writable = $record->getApiWritableFields($context->getMember(), $context->getVariant(), $entry);
        $position = $entry->isHierarchy() && $record->exists() ? [$entry->getSortField(), $entry->getGroupField()] : [];
        foreach ($names as $name) {
            if (in_array($name, RecordWriter::NEVER_WRITABLE, true)
                || in_array($name, $position, true)
                || !in_array($name, $writable, true)
            ) {
                throw new ApiException(422, 'field_not_writable', 'This field cannot be written.', $name);
            }
        }
    }

    /**
     * A stored value can fail its own validator, so an error on a field that was not sent is ignored.
     */
    private function assertValid(Form $form, array $names): void
    {
        foreach ($form->validate()->getMessages() as $message) {
            $field = $message['fieldName'] ?? null;
            if ($field && !in_array($field, $names, true)) {
                continue;
            }
            throw new ApiException(422, 'validation_failed', strip_tags((string) $message['message']), $field ?: null);
        }
    }
}
