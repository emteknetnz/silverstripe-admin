<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormField;
use SilverStripe\ORM\DataObject;

/**
 * Names the form fields that carry a value of the record by the key the representation and a write body use.
 */
class ApiKeyMapper
{
    use Injectable;

    /**
     * @return array<string, string> API key by form field name, without a trailing []
     */
    public function map(Form $form): array
    {
        $record = $form->getRecord();
        if (!$record instanceof DataObject) {
            return [];
        }
        $schema = DataObject::getSchema();
        $class = $record::class;
        $map = [];
        foreach ($form->Fields()->getDataFields(true) as $field) {
            $name = preg_replace('/\[\]$/', '', $field->getName());
            if ($name !== 'ID' && $schema->fieldSpec($class, $name)
                || $schema->manyManyComponent($class, $name)
                || $field->hasMethod('getApiValue')
            ) {
                $map[$name] = $name;
            } elseif ($schema->hasOneComponent($class, $name)) {
                $map[$name] = $name . 'ID';
            }
        }
        return $map;
    }

    /**
     * The data field of the form that carries an API key
     *
     * @param array<string, string> $map API key by form field name, from map()
     */
    public function findField(Form $form, array $map, string $key): ?FormField
    {
        $name = array_search($key, $map, true);
        if ($name === false) {
            return null;
        }
        foreach ($form->Fields()->getDataFields(true) as $field) {
            if (preg_replace('/\[\]$/', '', $field->getName()) === $name) {
                return $field;
            }
        }
        return null;
    }
}
