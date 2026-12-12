<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\Schema\FormSchema;
use SilverStripe\Forms\TreeDropdownField;
use SilverStripe\Forms\TreeMultiselectField;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\Relation;
use SilverStripe\Security\Security;

/**
 * Turns a form into FormSchema output with every field URL removed, because a field has no URL of its own in the API.
 */
class ServedSchemaFactory
{
    use Injectable;

    /**
     * @param bool $isMarkingPickers Names ApiTreePicker for each tree field over a served class, with
     * data.picker.multiple for a TreeMultiselectField.
     * @param bool $isTypingValues Replaces each state value of a field that carries a record value with the value the
     * representation holds. Off for version forms, which hold diff HTML, and for forms with no record of their own.
     * @param ApiContext|null $context Names the record and variant that a list picker sends back with its requests.
     * A record form passes it, and a field with saveApiIDs() over a served class then becomes a list picker.
     */
    public function createSchema(Form $form, string $schemaID, bool $isMarkingPickers = false, bool $isTypingValues = false, ?ApiContext $context = null): array
    {
        $layouts = $this->readLayoutEntries($form);
        $pickers = $isMarkingPickers ? $this->readTreePickers($form) : [];
        $schema = FormSchema::singleton()->getMultipartSchema('schema,state', $schemaID, $form);
        if (isset($schema['schema']['fields'])) {
            $schema['schema']['fields'] = $this->stripFieldUrls($schema['schema']['fields'], $layouts);
            $schema['schema']['fields'] = $this->applyPickers($schema['schema']['fields'], $pickers);
            $schema['schema']['fields'] = $this->applyComponentFiles($schema['schema']['fields'], $form);
            $schema = $this->applyApiNames($schema, $form, $isTypingValues);
            if ($context) {
                $schema = $this->applyListPickers($schema, $this->readListPickers($form, $context));
            }
        }
        return $schema;
    }

    /**
     * Runs last, because layouts, pickers and component files look fields up by form name.
     */
    private function applyApiNames(array $schema, Form $form, bool $isTypingValues): array
    {
        $record = $form->getRecord();
        $values = $isTypingValues && $record instanceof DataObject ? RecordRepresenter::singleton()->representValues($record, $form) : [];
        $map = ApiFieldNames::singleton()->map($form);
        $clashes = $this->findClashingGroupIDs($schema['schema']['fields']);
        $keysByID = [];
        $schema['schema']['fields'] = $this->renameSchemaFields($schema['schema']['fields'], $map, $clashes, $keysByID);
        if (isset($schema['state']['fields'])) {
            $seen = [];
            foreach ($schema['state']['fields'] as $index => $entry) {
                $id = $entry['id'] ?? '';
                if (isset($clashes[$id]) && !isset($seen[$id])) {
                    $seen[$id] = true;
                    $schema['state']['fields'][$index]['id'] = $id . '_Group';
                } elseif (isset($keysByID[$id])) {
                    $schema['state']['fields'][$index]['name'] = $keysByID[$id];
                    if (array_key_exists($keysByID[$id], $values)) {
                        $schema['state']['fields'][$index]['value'] = $values[$keysByID[$id]];
                    }
                }
            }
        }
        return $schema;
    }

    /**
     * @return array<string, true> The IDs a structural entry shares with a field of its own children
     */
    private function findClashingGroupIDs(array $fields, array $ancestorIDs = []): array
    {
        $clashes = [];
        foreach ($fields as $field) {
            $id = $field['id'] ?? '';
            if (in_array($id, $ancestorIDs, true)) {
                $clashes[$id] = true;
            }
            if (isset($field['children'])) {
                $clashes += $this->findClashingGroupIDs($field['children'], [...$ancestorIDs, $id]);
            }
        }
        return $clashes;
    }

    private function renameSchemaFields(array $fields, array $map, array $clashes, array &$keysByID): array
    {
        foreach ($fields as $index => $field) {
            $name = preg_replace('/\[\]$/', '', $field['name'] ?? '');
            if (isset($field['children'])) {
                $field['children'] = $this->renameSchemaFields($field['children'], $map, $clashes, $keysByID);
                if (isset($clashes[$field['id'] ?? ''])) {
                    $field['id'] .= '_Group';
                }
            } elseif (isset($map[$name])) {
                $name = $map[$name];
                $keysByID[$field['id'] ?? ''] = $name;
            }
            if (isset($field['name'])) {
                $field['name'] = $name;
            }
            $fields[$index] = $field;
        }
        return $fields;
    }

    /**
     * A form field with getApiLayoutEntry() holds no value of the record. An empty answer removes it from the form.
     *
     * @return array<string, array> The data of each kept entry, by field name: layout, and slots when its class declares any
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
                $data = ['layout' => $layout];
                $slots = ComponentRegistry::singleton()->resolveSlots(get_class($field));
                if ($slots) {
                    $data['slots'] = $slots;
                }
                $layouts[$field->getName()] = $data;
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
                $picker = ['kind' => 'tree', 'list' => $entry->getLink()];
                if ($field instanceof TreeMultiselectField) {
                    $picker['multiple'] = true;
                }
                $pickers[$field->getName()] = $picker;
            }
        }
        return $pickers;
    }

    /**
     * A multi-value field with saveApiIDs() over a served class, such as a TagField, is a picker of IDs.
     *
     * @return array<string, array> The data.picker of each such field, by field name
     */
    private function readListPickers(Form $form, ApiContext $context): array
    {
        $record = $context->getRecord();
        $entry = $context->getEntry();
        $address = $entry->getAddress() . ($entry->isSingleton() ? '' : '/' . ($record->exists() ? $record->ID : 'new'));
        $pickers = [];
        foreach ($form->Fields()->dataFields() as $field) {
            if (!$field->hasMethod('saveApiIDs') || !$field->hasMethod('getOptionSource')) {
                continue;
            }
            $source = $field->getOptionSource();
            $target = $source instanceof DataList ? $this->findEntryForClass($source->dataClass()) : null;
            if (!$target) {
                continue;
            }
            $name = $field->getName();
            $relation = $record->exists() && $record->hasMethod($name) ? $record->$name() : null;
            $selected = [];
            if ($relation instanceof Relation) {
                foreach ($relation as $item) {
                    $selected[] = ['ID' => $item->ID, 'Title' => $item->Title];
                }
            }
            $pickers[$name] = [
                'kind' => 'list',
                'multiple' => true,
                'list' => $target->getLink(),
                'context' => ['record' => $address, 'variant' => $context->getVariant(), 'relation' => $name],
                'selected' => $selected,
                'create' => $target->getClassName()::singleton()->canCreate($context->getMember()),
            ];
        }
        return $pickers;
    }

    /**
     * Runs after the renames, so field names are API keys. The picker holds the options, so the field's own
     * option keys go, from the schema and from the state.
     */
    private function applyListPickers(array $schema, array $pickers): array
    {
        if (!$pickers) {
            return $schema;
        }
        $schema['schema']['fields'] = $this->markListPickers($schema['schema']['fields'], $pickers);
        foreach ($schema['state']['fields'] ?? [] as $index => $entry) {
            if (isset($pickers[$entry['name'] ?? ''])) {
                unset($schema['state']['fields'][$index]['optionUrl'], $schema['state']['fields'][$index]['creatable']);
            }
        }
        return $schema;
    }

    private function markListPickers(array $fields, array $pickers): array
    {
        foreach ($fields as $index => $field) {
            if (isset($pickers[$field['name'] ?? ''])) {
                $field['component'] = 'ApiMultiPicker';
                unset($field['data']['options'], $field['data']['optionUrl'], $field['data']['creatable'], $field['data']['value']);
                $field['data']['picker'] = $pickers[$field['name']];
            }
            if (isset($field['children'])) {
                $field['children'] = $this->markListPickers($field['children'], $pickers);
            }
            $fields[$index] = $field;
        }
        return $fields;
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
            if ($formField instanceof RelationGridField && $record) {
                $url = ComponentRegistry::singleton()->resolveRelation(get_class($record), $formField->getName()) ?? $url;
            }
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
                $field['data'] = $layouts[$field['name']];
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
