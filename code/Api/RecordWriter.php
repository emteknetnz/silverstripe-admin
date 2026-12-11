<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Extensible;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Validation\ValidationException;
use SilverStripe\Forms\CheckboxField;
use SilverStripe\Forms\FileHandleField;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormField;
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
        $keys = array_map('strval', array_keys($data));
        $this->assertWritable($context, $keys);
        OptionsResolver::singleton()->assertWithinCandidates($context, $form, $data);
        $map = ApiFieldNames::singleton()->map($form);
        $formData = [];
        foreach ($data as $key => $value) {
            $name = array_search((string) $key, $map, true);
            $name = $name === false ? (string) $key : (string) $name;
            $formData[$name] = $this->toFormValue($form->Fields()->dataFieldByName($name), $value);
        }
        $names = array_keys($formData);
        $this->assertFieldValues($form, $formData);
        $record = $context->getRecord();
        $conn = DB::get_conn();
        // withTransaction() catches only Exception, so a PHP Error would leave the transaction open
        $conn->transactionStart();
        try {
            $form->loadDataFrom($formData, Form::MERGE_DEFAULT, $names);
            $this->assertValid($form, $names, $map);
            $idFields = $this->findIDFields($form, $names);
            $plainNames = array_values(array_diff($names, array_keys($idFields)));
            // An empty field list means every field to Form::saveInto()
            if ($plainNames) {
                $form->saveInto($record, $plainNames);
            }
            foreach ($idFields as $name => $field) {
                $field->saveApiIDs($record, array_values(array_filter((array) $formData[$name])));
            }
            $record->write();
            $this->extend('onAfterWriteInTransaction', $record, $names);
            $conn->transactionEnd();
        } catch (Throwable $e) {
            $conn->transactionRollback();
            if ($e instanceof ValidationException) {
                $field = null;
                $text = null;
                foreach ($e->getResult()->getMessages() as $message) {
                    $field = $field ?? ($message['fieldName'] ?? null);
                    // The exception message adds the field, record and class in dev mode, so the first message is used
                    $text = $text ?? $message['message'];
                }
                throw new ApiException(422, 'validation_failed', strip_tags($text ?? $e->getMessage()), $field ? ($map[$field] ?? $field) : null);
            }
            throw $e;
        }
    }

    /**
     * A field with assertApiValue() refuses a value it would discard on save. Runs before the transaction opens.
     */
    private function assertFieldValues(Form $form, array $formData): void
    {
        foreach ($formData as $name => $value) {
            $field = $form->Fields()->dataFieldByName((string) $name);
            if ($field?->hasMethod('assertApiValue')) {
                $field->assertApiValue($value);
            }
        }
    }

    /**
     * A field with saveApiIDs() takes the sent IDs, because its saveInto() reads each value as a title.
     *
     * @param string[] $names Form names of the sent fields
     * @return array<string, FormField>
     */
    private function findIDFields(Form $form, array $names): array
    {
        $fields = [];
        foreach ($names as $name) {
            $field = $form->Fields()->dataFieldByName($name);
            if ($field?->hasMethod('saveApiIDs')) {
                $fields[$name] = $field;
            }
        }
        return $fields;
    }

    /**
     * Writability comes only from the record's getApiWritableFields(). A hierarchy entry also refuses its sort and group
     * keys in a PATCH, because a plain write skips the parent checks and the renumbering that its move action does.
     */
    private function assertWritable(ApiContext $context, array $names): void
    {
        $record = $context->getRecord();
        $entry = $context->getEntry();
        $writable = $record->getApiWritableFields($context->getMember(), $context->getVariant(), $entry, $context->getParent());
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
     * An upload field takes its IDs as {"Files": [...]}, which the API does not use.
     */
    private function toFormValue(?FormField $field, mixed $value): mixed
    {
        if (is_bool($value) && !$field instanceof CheckboxField) {
            // a choice field lists its options as 0 and 1
            return $value ? '1' : '0';
        }
        if (!$field instanceof FileHandleField) {
            return $value;
        }
        $ids = array_values(array_filter(is_array($value) ? $value : [$value]));
        return ['Files' => $ids];
    }

    /**
     * A stored value can fail its own validator, so an error on a field that was not sent is ignored.
     *
     * @param string[] $names Form names of the sent fields
     * @param array<string, string> $map API key by form name
     */
    private function assertValid(Form $form, array $names, array $map): void
    {
        foreach ($form->validate()->getMessages() as $message) {
            $field = $message['fieldName'] ?? null;
            if ($field && !in_array($field, $names, true)) {
                continue;
            }
            throw new ApiException(422, 'validation_failed', strip_tags((string) $message['message']), $field ? ($map[$field] ?? $field) : null);
        }
    }
}
