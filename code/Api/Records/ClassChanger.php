<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\Api\LiveTableGuard;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\Form;
use SilverStripe\ORM\DataObject;

/**
 * Changes the class of a record when a PATCH sends ClassName alone, and the form of the record offers ClassName as a
 * writable field. The model makes the swap through changeApiClass(), and the write is a draft write.
 */
class ClassChanger
{
    use Injectable;

    /**
     * @param array<string, mixed> $data The decoded JSON object
     */
    public function isClassChange(ApiContext $context, Form $form, array $data): bool
    {
        if (!array_key_exists('ClassName', $data)) {
            return false;
        }
        $writable = ServedFormFactory::singleton()->findContextWritableKeys($form, $context)
            ?? $context->getRecord()->getApiWritableFields($context->getMember(), $context->getVariant());
        return in_array('ClassName', $writable, true);
    }

    /**
     * @param array<string, mixed> $data The decoded JSON object
     * @throws ApiException 422 for another key beside ClassName, or for a class that the form and the entry do not offer
     */
    public function change(ApiContext $context, Form $form, array $data): void
    {
        foreach (array_keys($data) as $key) {
            if ($key !== 'ClassName') {
                throw new ApiException(
                    422,
                    'field_not_writable',
                    _t(__CLASS__ . '.FIELD_NOT_WRITABLE', 'The "{key}" field cannot be sent with a class change.', ['key' => (string) $key]),
                    (string) $key
                );
            }
        }
        $record = $context->getRecord();
        $className = $data['ClassName'];
        if ($className === $record->ClassName) {
            return;
        }
        $offered = array_keys($form->Fields()->dataFieldByName('ClassName')->getSource());
        if (!is_string($className)
            || !in_array($className, $offered, true)
            || !in_array($className, $context->getEntry()->getCreatableClassNames(), true)
        ) {
            throw new ApiException(
                422,
                'value_not_allowed',
                _t(__CLASS__ . '.VALUE_NOT_ALLOWED', 'The record cannot change to this class.'),
                'ClassName'
            );
        }
        /** @var class-string<DataObject> $className */
        RecordWriter::create()->inTransaction(function () use ($record, $className) {
            $guard = LiveTableGuard::singleton();
            $liveBefore = $guard->snapshot($record);
            $changed = $record->hasMethod('changeApiClass') ? $record->changeApiClass($className) : $record->newClassInstance($className);
            $changed->write();
            $guard->checkUnchanged($record, $liveBefore);
        });
    }
}
