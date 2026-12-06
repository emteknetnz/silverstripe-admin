<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\Controller;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\ORM\DataObject;
use SilverStripe\Versioned\Versioned;

/**
 * Action rollback: copies one version to the draft stage with the records the record owns.
 */
class RollbackHandler
{
    use Injectable;

    public function handle(ApiContext $context, array $data): void
    {
        foreach (array_keys($data) as $key) {
            if ($key !== 'version') {
                throw new ApiException(422, 'field_not_writable', 'Only version can be sent.', (string) $key);
            }
        }
        $number = $data['version'] ?? null;
        if (!is_int($number) || $number < 1) {
            throw new ApiException(422, 'validation_failed', 'The version must be a positive whole number.', 'version');
        }
        $record = $context->getRecord();
        $version = Versioned::get_version($record::class, $record->ID, $number);
        if (!$version) {
            throw new ApiException(422, 'version_not_found', 'The version does not exist.', 'version');
        }
        $this->assertProtectedFieldsUnchanged($context, $version);
        $record->rollbackRecursive($number);
    }

    /**
     * The group field always counts as protected, and so does a field that a form of the user shows read-only.
     * A rollback copies every column, so it must not change them.
     */
    private function assertProtectedFieldsUnchanged(ApiContext $context, DataObject $version): void
    {
        $record = $context->getRecord();
        $entry = $context->getEntry();
        $protected = [$entry->getGroupField() => true];
        $variants = array_merge([''], array_keys($entry->getVariants()));
        foreach ($variants as $variant) {
            $variantContext = ApiContext::create($context->getMember(), $entry, $record, $variant, false);
            $form = ServedFormFactory::singleton()->createForm($variantContext, Controller::curr());
            foreach ($form->Fields()->dataFields() as $name => $field) {
                if (($field->isReadonly() || $field->isDisabled()) && DataObject::getSchema()->databaseField($record::class, $name)) {
                    $protected[$name] = true;
                }
            }
        }
        foreach (array_keys($protected) as $name) {
            if ((string) $version->getField($name) !== (string) $record->getField($name)) {
                throw new ApiException(403, 'forbidden', 'The version changes a field that you cannot edit.', $name);
            }
        }
    }
}
