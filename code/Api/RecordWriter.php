<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Extensible;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Validation\ValidationException;
use SilverStripe\Forms\CheckboxField;
use SilverStripe\Forms\FileHandleField;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\SingleSelectField;
use SilverStripe\Forms\TreeMultiselectField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DB;
use SilverStripe\ORM\FieldType\DBComposite;
use SilverStripe\ORM\FieldType\DBHTMLText;
use Throwable;

/**
 * Writes the sent keys of a PATCH or POST through the record's own form, and deletes a record, each in one transaction.
 * The record's getApiWritableFields() decides what is writable.
 */
class RecordWriter
{
    use Extensible;
    use Injectable;

    /**
     * @param array<string, mixed> $data The decoded JSON object
     * @throws ApiException 422 for a refused key or a validation failure, and nothing is written
     */
    public function write(ApiContext $context, Form $form, array $data): void
    {
        $this->save($context, $form, $this->prepare($context, $form, $data));
    }

    /**
     * Every check that runs before the transaction: the keys, their shapes and the candidate IDs. A batch prepares
     * every row before it saves one.
     *
     * @param array<string, mixed> $data The decoded JSON object
     * @return array{keys: string[], map: array<string, string>, names: string[], formData: array<string, mixed>}
     * @throws ApiException 422 for a key that is not writable or a value of a wrong shape
     */
    public function prepare(ApiContext $context, Form $form, array $data): array
    {
        $record = $context->getRecord();
        $keys = array_map('strval', array_keys($data));
        $map = ApiFieldNames::singleton()->map($form);
        $this->assertSupported($form, $map, $keys);
        $this->assertWritable($context, $keys);
        $names = [];
        $formData = [];
        foreach ($data as $key => $value) {
            $field = ApiFieldNames::singleton()->findField($form, $map, (string) $key) ?? throw $this->createNotWritable((string) $key);
            $this->assertShape($record, $field, (string) $key, $value);
            if ($field->hasMethod('assertApiValue')) {
                $field->assertApiValue($value);
            }
            $names[] = $field->getName();
            $formData[$field->getName()] = $this->toFormValue($field, $value);
        }
        OptionsResolver::singleton()->assertIDsAllowed($context, $form, $map, $data);
        return ['keys' => $keys, 'map' => $map, 'names' => $names, 'formData' => $formData];
    }

    /**
     * @param array{keys: string[], map: array<string, string>, names: string[], formData: array<string, mixed>} $prepared From prepare()
     * @throws ApiException 422 for a validation failure, and the transaction is rolled back
     */
    public function save(ApiContext $context, Form $form, array $prepared): void
    {
        ['keys' => $keys, 'map' => $map, 'names' => $names, 'formData' => $formData] = $prepared;
        $record = $context->getRecord();
        $isSaved = $record->exists();
        $this->inTransaction(function () use ($form, $record, $isSaved, $names, $formData, $map, $keys) {
            $guard = LiveTableGuard::singleton();
            $liveBefore = $guard->snapshot($record);
            $form->loadDataFrom($formData, Form::MERGE_DEFAULT, $names);
            $this->assertValid($form, $names, $map, $isSaved);
            $idNames = [];
            foreach ($names as $name) {
                if ($form->Fields()->dataFieldByName($name)?->hasMethod('saveApiIDs')) {
                    $idNames[] = $name;
                }
            }
            $plainNames = array_values(array_diff($names, $idNames));
            // An empty field list means every field to Form::saveInto()
            if ($plainNames) {
                $form->saveInto($record, $plainNames);
            }
            foreach ($idNames as $name) {
                $form->Fields()->dataFieldByName($name)->saveApiIDs($record, array_values(array_filter((array) $formData[$name])));
            }
            if ($isSaved) {
                $record->setApiKeptValues($this->readUnsentHtml($record, $names));
            }
            $record->write();
            $guard->assertUnchanged($record, $liveBefore);
            $this->extend('onAfterWriteInTransaction', $record, $keys);
        }, $map);
    }

    public function delete(ApiContext $context): void
    {
        $record = $context->getRecord();
        $this->inTransaction(function () use ($record) {
            $guard = LiveTableGuard::singleton();
            $liveBefore = $guard->snapshot($record);
            $record->delete();
            $guard->assertUnchanged($record, $liveBefore);
        }, []);
    }

    /**
     * withTransaction() catches only Exception, so a PHP Error would leave the transaction open.
     *
     * @param array<string, string> $map API key by form field name
     * @return mixed What $work returns
     * @throws ApiException 422 for a ValidationException, and the transaction is rolled back for any Throwable
     */
    public function inTransaction(callable $work, array $map = []): mixed
    {
        $conn = DB::get_conn();
        $conn->transactionStart();
        try {
            $result = $work();
            $conn->transactionEnd();
            return $result;
        } catch (Throwable $e) {
            $conn->transactionRollback();
            if ($e instanceof ValidationException) {
                $message = $e->getResult()->getMessages()[0] ?? null;
                $field = $message['fieldName'] ?? null;
                throw new ApiException(
                    422,
                    'validation_failed',
                    $message ? $this->createPlainText($message) : $e->getMessage(),
                    $field ? ($map[$field] ?? $field) : null
                );
            }
            throw $e;
        }
    }

    /**
     * @param string[] $names Form names of the sent fields
     * @return array<string, string>
     */
    private function readUnsentHtml(DataObject $record, array $names): array
    {
        $values = [];
        foreach (array_keys(DataObject::getSchema()->fieldSpecs($record::class)) as $name) {
            if ($record->dbObject($name) instanceof DBHTMLText && !in_array($name, $names, true)) {
                $values[$name] = $record->getField($name);
            }
        }
        return $values;
    }

    /**
     * A field with no schema form is refused before any other check, even for a user who may edit.
     *
     * @param array<string, string> $map
     * @param string[] $keys
     */
    private function assertSupported(Form $form, array $map, array $keys): void
    {
        foreach ($keys as $key) {
            if (ApiFieldNames::singleton()->findField($form, $map, $key) instanceof UnsupportedField) {
                throw new ApiException(
                    422,
                    'field_not_supported',
                    _t(__CLASS__ . '.FIELD_NOT_SUPPORTED', 'The "{key}" field cannot be written yet.', ['key' => $key]),
                    $key
                );
            }
        }
    }

    /**
     * @param string[] $keys
     * @throws ApiException 422 for a key the record's getApiWritableFields() does not return
     */
    private function assertWritable(ApiContext $context, array $keys): void
    {
        $writable = $context->getRecord()->getApiWritableFields($context->getMember(), $context->getVariant());
        foreach ($keys as $key) {
            if (!in_array($key, $writable, true)) {
                throw $this->createNotWritable($key);
            }
        }
    }

    /**
     * An array is only for a multi-valued field or a composite one, whose keys are the parts of the field.
     */
    private function assertShape(DataObject $record, FormField $field, string $key, mixed $value): void
    {
        if (!is_array($value)) {
            return;
        }
        $dbField = $record->dbObject($key);
        if ($dbField instanceof DBComposite) {
            if (array_diff(array_map('strval', array_keys($value)), array_keys($dbField->compositeDatabaseFields()))) {
                throw $this->createNotWritable($key);
            }
            return;
        }
        if ($field->getSchemaDataType() !== FormField::SCHEMA_DATA_TYPE_MULTISELECT && !$field instanceof TreeMultiselectField) {
            throw new ApiException(
                422,
                'field_not_scalar',
                _t(__CLASS__ . '.FIELD_NOT_SCALAR', 'The "{key}" field takes one value.', ['key' => $key]),
                $key
            );
        }
    }

    private function createNotWritable(string $key): ApiException
    {
        return new ApiException(
            422,
            'field_not_writable',
            _t(__CLASS__ . '.FIELD_NOT_WRITABLE', 'The "{key}" field does not exist or cannot be changed.', ['key' => $key]),
            $key
        );
    }

    /**
     * An upload field takes its IDs as {"Files": [...]}, which the API does not use.
     */
    private function toFormValue(FormField $field, mixed $value): mixed
    {
        if (is_bool($value) && !$field instanceof CheckboxField) {
            // A choice field lists its options as 0 and 1
            return $value ? '1' : '0';
        }
        if ($field instanceof SingleSelectField && $field->getHasEmptyDefault() && ($value === 0 || $value === null)) {
            // The record reads a missing relation as 0 and the field lists its empty option as ''
            return '';
        }
        if (!$field instanceof FileHandleField) {
            return $value;
        }
        return ['Files' => array_values(array_filter([$value]))];
    }

    /**
     * A stored value can fail its own validator, so on a saved record an error on a field that was not sent is ignored.
     *
     * @param string[] $names Form names of the sent fields
     * @param array<string, string> $map API key by form field name
     */
    private function assertValid(Form $form, array $names, array $map, bool $isSaved): void
    {
        foreach ($form->validate()->getMessages() as $message) {
            $field = $message['fieldName'] ?? null;
            if ($isSaved && $field && !in_array($field, $names, true)) {
                continue;
            }
            throw new ApiException(422, 'validation_failed', $this->createPlainText($message), $field ? ($map[$field] ?? $field) : null);
        }
    }

    /**
     * @param array{message: string, messageCast?: string} $message
     */
    private function createPlainText(array $message): string
    {
        $text = (string) $message['message'];
        return ($message['messageCast'] ?? '') === 'html' ? html_entity_decode(strip_tags($text), ENT_QUOTES) : $text;
    }
}
