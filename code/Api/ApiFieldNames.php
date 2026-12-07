<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\Form;
use SilverStripe\ORM\DataObject;

/**
 * Names the form fields that carry a value of the record by the key the representation and the PATCH body use.
 */
class ApiFieldNames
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
        $class = get_class($record);
        $map = [];
        foreach ($form->Fields()->dataFields() as $field) {
            if ($field instanceof UnsupportedField && $field->isSecret()) {
                continue;
            }
            $name = preg_replace('/\[\]$/', '', $field->getName());
            if ($record->hasDatabaseField($name) || $schema->hasManyComponent($class, $name) || $schema->manyManyComponent($class, $name)) {
                $map[$name] = $name;
            } elseif ($schema->hasOneComponent($class, $name)) {
                $map[$name] = $name . 'ID';
            }
        }
        return $map;
    }

    public function toApiKey(Form $form, string $name): ?string
    {
        return $this->map($form)[$name] ?? null;
    }

    public function toFormName(Form $form, string $key): ?string
    {
        $name = array_search($key, $this->map($form), true);
        return $name === false ? null : (string) $name;
    }
}
