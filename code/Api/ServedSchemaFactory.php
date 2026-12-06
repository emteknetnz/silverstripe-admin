<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\Schema\FormSchema;
use SilverStripe\Forms\TreeDropdownField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Security;

/**
 * Turns a form into FormSchema output with every field URL removed, because a field has no URL of its own in the API.
 */
class ServedSchemaFactory
{
    use Injectable;

    /**
     * @param bool $isMarkingPickers Names ApiTreePicker for each tree field over a served class. Off for record
     * forms until the shell client renders the picker.
     */
    public function createSchema(Form $form, string $schemaParts, string $schemaID, bool $isMarkingPickers = false): array
    {
        $layouts = $this->readLayoutEntries($form);
        $pickers = $isMarkingPickers ? $this->readTreePickers($form) : [];
        $schema = FormSchema::singleton()->getMultipartSchema($schemaParts ?: 'schema', $schemaID, $form);
        if (isset($schema['schema']['fields'])) {
            $schema['schema']['fields'] = $this->stripFieldUrls($schema['schema']['fields'], $layouts);
            $schema['schema']['fields'] = $this->applyPickers($schema['schema']['fields'], $pickers);
            $schema['schema']['fields'] = $this->applyComponentFiles($schema['schema']['fields'], $form);
        }
        return $schema;
    }

    /**
     * A form field with getApiLayoutEntry() holds no value of the record. An empty answer removes it from the form.
     *
     * @return array<string, array> The data.layout of each kept entry, by field name
     */
    private function readLayoutEntries(Form $form): array
    {
        $entries = [];
        $form->Fields()->recursiveWalk(function (FormField $field) use (&$entries) {
            if ($field->hasMethod('getApiLayoutEntry')) {
                $entries[] = $field;
            }
        });
        $layouts = [];
        foreach ($entries as $field) {
            $layout = $field->getApiLayoutEntry(Security::getCurrentUser());
            if ($layout) {
                $layouts[$field->getName()] = $layout;
            } else {
                $field->getContainerFieldList()?->remove($field);
            }
        }
        return $layouts;
    }

    /**
     * @return array<string, array> The data.picker of each tree field over a served class, by field name
     */
    private function readTreePickers(Form $form): array
    {
        $pickers = [];
        foreach ($form->Fields()->dataFields() as $field) {
            if (!$field instanceof TreeDropdownField) {
                continue;
            }
            $entry = $this->findEntryForClass($field->getSourceObject());
            if ($entry) {
                $pickers[$field->getName()] = ['kind' => 'tree', 'list' => $entry->getLink()];
            }
        }
        return $pickers;
    }

    private function findEntryForClass(string $className): ?ServedClass
    {
        foreach (ResourceRegistry::singleton()->getServedClasses() as $entry) {
            if (!$entry->isContextOnly() && $entry->isServedClassName($className)) {
                return $entry;
            }
        }
        return null;
    }

    private function applyPickers(array $fields, array $pickers): array
    {
        foreach ($fields as $index => $field) {
            if (isset($pickers[$field['name'] ?? ''])) {
                $field['component'] = 'ApiTreePicker';
                $field['data']['picker'] = $pickers[$field['name']];
            }
            if (isset($field['children'])) {
                $field['children'] = $this->applyPickers($field['children'], $pickers);
            }
            $fields[$index] = $field;
        }
        return $fields;
    }

    /**
     * Adds componentFile to each field the component registry resolves, and leaves component as it is.
     */
    private function applyComponentFiles(array $fields, Form $form): array
    {
        $formFields = [];
        $form->Fields()->recursiveWalk(function (FormField $field) use (&$formFields) {
            $formFields[$field->getName()] ??= $field;
        });
        $record = $form->getRecord();
        return $this->addComponentFiles($fields, $formFields, $record instanceof DataObject ? $record : null);
    }

    private function addComponentFiles(array $fields, array $formFields, ?DataObject $record): array
    {
        foreach ($fields as $index => $field) {
            $formField = $formFields[$field['name'] ?? ''] ?? null;
            $url = $formField ? ComponentRegistry::singleton()->resolveField($formField, $record) : null;
            if ($url) {
                $field['componentFile'] = $url;
            }
            if (isset($field['children'])) {
                $field['children'] = $this->addComponentFiles($field['children'], $formFields, $record);
            }
            $fields[$index] = $field;
        }
        return $fields;
    }

    private function stripFieldUrls(array $fields, array $layouts): array
    {
        foreach ($fields as $index => $field) {
            if (isset($layouts[$field['name'] ?? ''])) {
                // The component builds its addresses from its own module's resource names, so no field data goes out
                $field['schemaType'] = FormField::SCHEMA_DATA_TYPE_STRUCTURAL;
                $field['data'] = ['layout' => $layouts[$field['name']]];
                unset($field['schema']);
                $fields[$index] = $field;
                continue;
            }
            $field = $this->stripUrls($field);
            if (isset($field['data']) && is_array($field['data'])) {
                $field['data'] = $this->stripUrls($field['data']);
            }
            if (isset($field['children'])) {
                $field['children'] = $this->stripFieldUrls($field['children'], $layouts);
            }
            $fields[$index] = $field;
        }
        return $fields;
    }

    private function stripUrls(array $data): array
    {
        foreach ($data as $key => $value) {
            $isUrlKey = is_string($key) && preg_match('/^url|(url|link|endpoint)$/i', $key);
            if ($isUrlKey || (is_string($value) && str_contains($value, '/field/'))) {
                unset($data[$key]);
            }
        }
        return $data;
    }
}
