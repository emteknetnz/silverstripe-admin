<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Forms;

use Psr\Log\LoggerInterface;
use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Fields\LayoutEntryField;
use SilverStripe\Admin\Api\Fields\RelationGridField;
use SilverStripe\Admin\Api\Fields\UnsupportedField;
use SilverStripe\Admin\Api\Operations\OperationDefinition;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\Operations\OperationRunner;
use SilverStripe\Admin\Api\Records\RecordRepresenter;
use SilverStripe\Admin\Api\Relations\RelationResolver;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\Api\Fields\ApiMultiPicker;
use SilverStripe\Admin\Api\Fields\ApiSinglePicker;
use SilverStripe\Admin\Api\Fields\ApiTreePicker;
use SilverStripe\Admin\Api\Fields\ApiUploadPicker;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Control\Director;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Forms\ChildFieldManager;
use SilverStripe\Forms\CompositeField;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\HTMLEditor\HTMLEditorField_Readonly;
use SilverStripe\Forms\HTMLReadonlyField;
use SilverStripe\Forms\LiteralField;
use SilverStripe\Forms\NumericField;
use SilverStripe\Forms\Schema\FormSchema;
use SilverStripe\Forms\SearchableDropdownField;
use SilverStripe\Forms\SearchableMultiDropdownField;
use SilverStripe\Forms\SelectionGroup;
use SilverStripe\Forms\TreeDropdownField;
use SilverStripe\Forms\TreeMultiselectField;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Group;
use stdClass;

/**
 * Turns the record's form into the schema answer: fields named by API key, state values equal to the
 * representation's, and no field action URLs or validation rules.
 */
class ServedSchemaFactory
{
    use Injectable;

    /**
     * The registry class of each picker component, which maps it to a file
     */
    private const PICKER_CLASSES = [
        'ApiSinglePicker' => ApiSinglePicker::class,
        'ApiMultiPicker' => ApiMultiPicker::class,
        'ApiTreePicker' => ApiTreePicker::class,
        'ApiUploadPicker' => ApiUploadPicker::class,
    ];

    /**
     * The keys of a schema field that the contract lists. Any other key moves into the field's data.
     */
    private const FIELD_KEYS = [
        'name', 'id', 'type', 'schemaType', 'component', 'componentFile', 'holderId', 'title', 'description',
        'rightTitle', 'leftTitle', 'source', 'extraClass', 'readOnly', 'disabled', 'autoFocus', 'attributes',
        'data', 'titleTip', 'children',
    ];

    private const STATE_KEYS = ['id', 'name', 'value', 'message', 'data', 'source', 'hideNav'];

    /**
     * @return array{schema: array, state: array, etag?: string, meta: array} The etag is present for a saved record only
     */
    public function createSchema(Form $form, ApiContext $context): array
    {
        $record = $context->getRecord();
        $values = RecordRepresenter::singleton()->representValues($record, $form->Fields());
        $schema = FormSchema::singleton()->getSchema($form);
        $state = FormSchema::singleton()->getState($form);
        $keys = $this->readApiKeys($form, $record);
        $clashes = $this->findClashingGroupIDs($schema['fields']);
        $keysByID = [];
        $formFields = $this->indexFields($form);
        $schema['fields'] = $this->prepareFields($schema['fields'], $keys, $clashes, $keysByID, $formFields, $record);
        $schema['actions'] = $this->prepareFields($schema['actions'], [], [], $keysByID, $formFields);
        $sentValues = RecordRepresenter::singleton()->refreshValues($record, $form->Fields(), $values);
        $state['fields'] = $this->prepareStates($state['fields'], $keysByID, $clashes, $sentValues, $form);
        $pickers = $this->readListPickers($form, $context, $keys)
            + $this->markOperations($this->readTreePickers($form, $keys), $form, $context);
        $schema['fields'] = $this->markListPickers($schema['fields'], $pickers);
        $state['fields'] = $this->cleanPickerStates($state['fields'], $pickers);
        foreach ($state['fields'] as $index => $entry) {
            $state['fields'][$index]['data'] = $entry['data'] ?: new stdClass();
        }
        $answer = ['schema' => $this->castEmptyObjects($schema), 'state' => $state];
        if ($record->isInDB()) {
            $answer['etag'] = RecordRepresenter::singleton()->createEtag($record, $values);
        }
        $registry = ComponentRegistry::singleton();
        $answer['meta'] = [
            'extensions' => $registry->resolveExtensions($record::class),
            'slots' => $registry->resolveSlots($record::class) ?: new stdClass(),
        ];
        $warnings = $this->warnUnsupportedFields($form);
        if ($warnings && Director::isDev()) {
            $answer['meta']['warnings'] = $warnings;
        }
        return $answer;
    }

    /**
     * The schema answer of a form that belongs to no record, such as the filters of a report: the same field and state
     * rules as a record's form, with each field under its own name.
     *
     * @return array{schema: array, state: array}
     */
    public function createFilterSchema(Form $form): array
    {
        $schema = FormSchema::singleton()->getSchema($form);
        $state = FormSchema::singleton()->getState($form);
        $keysByID = [];
        $formFields = $this->indexFields($form);
        $schema['fields'] = $this->prepareFields($schema['fields'], [], [], $keysByID, $formFields);
        $schema['actions'] = $this->prepareFields($schema['actions'], [], [], $keysByID, $formFields);
        $state['fields'] = $this->prepareStates($state['fields'], $keysByID, [], [], $form);
        $pickers = $this->readTreePickers($form);
        $schema['fields'] = $this->markListPickers($schema['fields'], $pickers);
        $state['fields'] = $this->cleanPickerStates($state['fields'], $pickers);
        $state['fields'] = $this->castNumberStates($state['fields'], $form);
        foreach ($state['fields'] as $index => $entry) {
            $state['fields'][$index]['data'] = $entry['data'] ?: new stdClass();
        }
        return ['schema' => $this->castEmptyObjects($schema), 'state' => $state];
    }

    /**
     * A numeric field's own value is text in the number format of the locale, such as "1,800"
     */
    private function castNumberStates(array $states, Form $form): array
    {
        foreach ($states as $index => $entry) {
            $field = $form->Fields()->dataFieldByName($entry['name']);
            if ($field instanceof NumericField) {
                $value = $field->dataValue();
                $states[$index]['value'] = is_numeric($value) ? $value + 0 : null;
            }
        }
        return $states;
    }

    /**
     * A tree dropdown or tree multi select over a served hierarchy is a tree picker, except a multi select of groups.
     * It has no context, and its selected list holds each record of the field's value that the user may view.
     *
     * @param array<string, string> $keys API key by form field name. A field with no key keeps its own name
     * @return array<string, array{component: string, picker: array, isTag: bool, value?: int[]}>
     */
    private function readTreePickers(Form $form, array $keys = []): array
    {
        $pickers = [];
        foreach ($form->Fields()->dataFields() as $field) {
            if (!$field instanceof TreeDropdownField) {
                continue;
            }
            $isMultiple = $field instanceof TreeMultiselectField;
            // A tree multi select of groups is a list picker, from readListPickers()
            if ($isMultiple && is_a($field->getSourceObject(), Group::class, true)) {
                continue;
            }
            $target = ResourceRegistry::singleton()->findListableForClass($field->getSourceObject());
            if (!$target || !$target->isHierarchy()) {
                continue;
            }
            $items = $isMultiple
                ? $field->getItems()
                : [DataObject::get_by_id($field->getSourceObject(), $field->getValue())];
            $ids = [];
            $selected = [];
            foreach ($items as $item) {
                if (!$item) {
                    continue;
                }
                $ids[] = (int) $item->ID;
                if ($item->canView()) {
                    $selected[] = ['ID' => (int) $item->ID, 'Title' => (string) $item->getTitle()];
                }
            }
            $name = preg_replace('/\[\]$/', '', $field->getName());
            $picker = [
                'component' => 'ApiTreePicker',
                'picker' => [
                    'kind' => 'tree',
                    'multiple' => $isMultiple,
                    'list' => $target->getLink(),
                    'selected' => $selected,
                ],
                'isTag' => false,
            ];
            // A list over a hierarchy holds every class of it, such as the files beside the folders
            if ($field->getSourceObject() !== $target->getClassName()) {
                $picker['picker']['filter'] = ['ClassName' => $field->getSourceObject()];
            }
            // The field's own state value is a word when empty, and a record-less form has no representation
            if ($isMultiple) {
                $picker['value'] = $ids;
            }
            $pickers[$keys[$name] ?? $name] = $picker;
        }
        return $pickers;
    }

    /**
     * A tree picker over a field that an operation changes names that operation, when this user may run it on this
     * record. A new record, a live read and a stored version name none, because no operation runs on them.
     *
     * @param array<string, array{component: string, picker: array, isTag: bool, value?: int[]}> $pickers
     * @return array<string, array{component: string, picker: array, isTag: bool, value?: int[]}>
     */
    private function markOperations(array $pickers, Form $form, ApiContext $context): array
    {
        $record = $context->getRecord();
        $isStoredVersion = $record->getSourceQueryParam('Versioned.mode') === 'version';
        if (!$pickers || !$record->isInDB() || $context->isLive() || $isStoredVersion) {
            return $pickers;
        }
        foreach (OperationRegistry::singleton()->findRecordOperationsFor($record::class) as $definition) {
            $keys = array_intersect($definition->getFields(), array_keys($pickers));
            if (!$keys || !$this->isOperationAllowed($definition, $form, $context)) {
                continue;
            }
            foreach ($keys as $key) {
                $pickers[$key]['picker']['operation'] = $definition->getName();
            }
        }
        return $pickers;
    }

    /**
     * The check of the operation route: the can*() method and the declared fields in the form of the operation
     */
    private function isOperationAllowed(OperationDefinition $definition, Form $form, ApiContext $context): bool
    {
        try {
            $writableKeys = $this->readServedWritableKeys($definition, $form, $context);
            OperationRunner::singleton()->checkRecordAllowed($definition, $context, $writableKeys);
        } catch (ApiException $exception) {
            return false;
        }
        return true;
    }

    /**
     * The writable keys of the served form, so the check builds no second form. Null when the check of the operation
     * would not build the same form: another variant, or a case of findContextWritableKeys()
     *
     * @return string[]|null
     */
    private function readServedWritableKeys(OperationDefinition $definition, Form $form, ApiContext $context): ?array
    {
        $lockedNames = $context->getLockedFieldNames();
        if ($lockedNames === null || $definition->getVariant() !== $context->getVariant()) {
            return null;
        }
        return ServedFormFactory::singleton()->findContextWritableKeys($form, $context, $lockedNames);
    }

    /**
     * Sends a warning to the logger for each field served as unsupported, so a developer sees which field needs a component.
     *
     * @return string[] The warnings
     */
    private function warnUnsupportedFields(Form $form): array
    {
        $warnings = [];
        $form->Fields()->recursiveWalk(function (FormField $field) use (&$warnings) {
            if ($field instanceof UnsupportedField) {
                $warnings[] = _t(
                    __CLASS__ . '.UNSUPPORTED_FIELD',
                    'The field "{name}" is a {className}, which has no schema form, so it is served as a read-only unsupported field.',
                    ['name' => $field->getName(), 'className' => $field->getOriginalClassName()]
                );
            }
        });
        foreach ($warnings as $warning) {
            Injector::inst()->get(LoggerInterface::class)->warning($warning);
        }
        return $warnings;
    }

    /**
     * @return array<string, string> API key by form field name, without a trailing [], for each data field of a record
     */
    private function readApiKeys(Form $form, DataObject $record): array
    {
        $schema = DataObject::getSchema();
        $keys = [];
        foreach ($form->Fields()->getDataFields(true) as $field) {
            $name = preg_replace('/\[\]$/', '', $field->getName());
            $isHasOne = !$schema->fieldSpec($record, $name) && $schema->hasOneComponent($record::class, $name);
            $keys[$name] = $isHasOne ? $name . 'ID' : $name;
        }
        return $keys;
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

    /**
     * @return array<string, array{group?: FormField, leaf?: FormField}> The form's fields by ID. A group and its
     * child can share an ID, so a CompositeField is kept apart from the other fields. The form's actions are indexed too.
     */
    private function indexFields(Form $form): array
    {
        $index = [];
        $add = function (FormField $field) use (&$index, &$add) {
            $index[$field->ID()][$field instanceof CompositeField ? 'group' : 'leaf'] = $field;
            // The children of a field manager are served as its children, so each needs its component file
            if ($field instanceof ChildFieldManager) {
                foreach ($field->getManagedFields() as $managed) {
                    $add($managed);
                }
            }
        };
        $form->Fields()->recursiveWalk($add);
        $form->Actions()->recursiveWalk($add);
        return $index;
    }

    /**
     * @param array<string, string> $keys API key by form field name
     * @param array<string, true> $clashes
     * @param array<int|string, string> $keysByID Filled with the API key of each renamed data field, by field ID
     * @param array<string, array{group?: FormField, leaf?: FormField}>|null $formFields From indexFields(). Null gives no componentFile
     * @param DataObject|null $record The record the form belongs to, which names a data field that has no title. Null leaves titles as they are
     */
    private function prepareFields(array $fields, array $keys, array $clashes, array &$keysByID, ?array $formFields = null, ?DataObject $record = null): array
    {
        foreach ($fields as $index => $field) {
            $formField = $this->findFormField($formFields, $field);
            $componentFile = $formField ? ComponentRegistry::singleton()->resolveField($formField, $record) : null;
            if ($record && $formField instanceof RelationGridField) {
                $componentFile = ComponentRegistry::singleton()->resolveRelation($record::class, $formField->getName()) ?? $componentFile;
            }
            $field = $this->stripUrls($field, false);
            unset($field['validation'], $field['customValidationMessage']);
            $extras = array_diff_key($field, array_flip(ServedSchemaFactory::FIELD_KEYS));
            $field = array_diff_key($field, $extras);
            $field['data'] = $this->stripUrls($extras + ($field['data'] ?? []));
            if ($formField instanceof LayoutEntryField) {
                $slots = ComponentRegistry::singleton()->resolveSlots($formField->getRegistryClass());
                if ($slots) {
                    $field['data']['slots'] = $slots;
                }
            }
            $name = preg_replace('/\[\]$/', '', $field['name'] ?? '');
            if ($record && !isset($field['children']) && ($field['schemaType'] ?? '') !== 'Structural' && in_array($field['title'] ?? null, [null, false, ''], true)) {
                $field['title'] = $record->fieldLabel($name);
            }
            if (isset($field['children'])) {
                $field['children'] = $this->prepareFields($field['children'], $keys, $clashes, $keysByID, $formFields, $record);
                // A selection group is the one container with a value, so it is a key as well
                if ($formField instanceof SelectionGroup && isset($keys[$name])) {
                    $name = $keys[$name];
                    $keysByID[$field['id'] ?? ''] = $name;
                }
                if (isset($clashes[$field['id'] ?? ''])) {
                    $field['id'] .= '_Group';
                }
            } elseif (isset($keys[$name])) {
                $name = $keys[$name];
                $keysByID[$field['id'] ?? ''] = $name;
            }
            $field['name'] = $name;
            $field['fieldClass'] = $formField ? $formField::class : FormField::class;
            if ($componentFile !== null) {
                $field['componentFile'] = $componentFile;
            }
            foreach (['readOnly', 'disabled', 'autoFocus'] as $flag) {
                $field[$flag] = (bool) ($field[$flag] ?? false);
            }
            foreach (['title', 'description', 'rightTitle', 'leftTitle'] as $text) {
                // A field with no such text can give false, where the contract has null
                $field[$text] = is_string($field[$text] ?? null) || is_array($field[$text] ?? null) ? $field[$text] : null;
            }
            // The editor options hold URLs, so they are in the state entry only
            unset($field['attributes']['data-config']);
            $field['attributes'] = $this->stringAttributes($field['attributes'] ?? []);
            $fields[$index] = $field;
        }
        return $fields;
    }

    private function findFormField(?array $formFields, array $field): ?FormField
    {
        $candidates = $formFields[$field['id'] ?? ''] ?? [];
        return $candidates[isset($field['children']) ? 'group' : 'leaf'] ?? ($candidates ? reset($candidates) : null);
    }

    /**
     * @return array<string, string> The attributes that have a value, as strings
     */
    private function stringAttributes(array $attributes): array
    {
        return array_map('strval', array_filter($attributes, fn ($value) => $value !== null && $value !== false));
    }

    /**
     * A field that picks records of a served class, by API key: the picker component and its data.picker. The kinds
     * are a searchable dropdown over a relation, a tree multi select of groups and a tag field over a served class.
     * A field whose target is not served keeps its own component.
     *
     * @param array<string, string> $keys API key by form field name
     * @return array<string, array{component: string, picker: array, isTag: bool}>
     */
    private function readListPickers(Form $form, ApiContext $context, array $keys): array
    {
        $record = $context->getRecord();
        $entry = $context->getEntry();
        $address = $entry->getAddress() . ($entry->isSingleton() ? '' : '/' . ($record->isInDB() ? $record->ID : 'new'));
        $pickers = [];
        foreach ($form->Fields()->dataFields() as $field) {
            // A version diff's setFailover() makes hasMethod() answer for the wrapped class on every diff field
            if ($field instanceof HTMLReadonlyField) {
                continue;
            }
            $name = preg_replace('/\[\]$/', '', $field->getName());
            $isTag = $field->hasMethod('saveApiIDs') && $field->hasMethod('getOptionSource');
            // A many-file upload field that is no picker is already replaced by an unsupported field
            $isUpload = $field->hasMethod('getIsMultiUpload');
            if ($isUpload) {
                [$relation, $targetClass] = $this->findRelationTarget($record, $name);
                $target = $targetClass ? ResourceRegistry::singleton()->findListableForClass($targetClass) : null;
                $isMultiple = $field->getIsMultiUpload();
            } elseif ($isTag) {
                $source = $field->getOptionSource();
                $target = $source instanceof DataList ? ResourceRegistry::singleton()->findListableForClass($source->dataClass()) : null;
                $relation = $name;
                $isMultiple = true;
            } else {
                $isMultiple = $field instanceof SearchableMultiDropdownField
                    || ($field instanceof TreeMultiselectField && is_a($field->getSourceObject(), Group::class, true));
                if (!$isMultiple && !$field instanceof SearchableDropdownField) {
                    continue;
                }
                [$relation, $targetClass] = $this->findRelationTarget($record, $name);
                $target = $targetClass ? ResourceRegistry::singleton()->findListableForClass($targetClass) : null;
            }
            if (!$target || !isset($keys[$name])) {
                continue;
            }
            if ($isUpload) {
                $pickers[$keys[$name]] = [
                    'component' => 'ApiUploadPicker',
                    'picker' => $this->createUploadPicker($field, $context, $target, $address, $relation, $isMultiple),
                    'isTag' => false,
                ];
                continue;
            }
            $pickerContext = $this->createPickerContext($context, $address, $relation);
            $picker = [
                'kind' => 'list',
                'multiple' => $isMultiple,
                'list' => $target->getLink(),
                'context' => $pickerContext,
                'selected' => $this->readSelected($record, $relation, $isMultiple),
            ];
            if ($isTag) {
                $picker['create'] = $target->canCreate($context->getMember());
            }
            $pickers[$keys[$name]] = [
                'component' => $isMultiple ? 'ApiMultiPicker' : 'ApiSinglePicker',
                'picker' => $picker,
                'isTag' => $isTag,
            ];
        }
        return $pickers;
    }

    /**
     * What a list read or an upload sends to name the form of the record and the relation.
     *
     * @return array<string, string|int>
     */
    private function createPickerContext(ApiContext $context, string $address, string $relation): array
    {
        $record = $context->getRecord();
        $pickerContext = ['record' => $address, 'relation' => $relation];
        if ($context->getVariant() !== '') {
            $pickerContext['variant'] = $context->getVariant();
        }
        if (!$record->isInDB()) {
            $pickerContext['class'] = $record::class;
            $pickerContext['parent'] = (int) ($record->ParentID ?? 0);
        }
        return $pickerContext;
    }

    /**
     * The data.picker of an upload field. A field that does not say one of its own limits has none.
     *
     * @return array<string, mixed>
     */
    private function createUploadPicker(
        FormField $field,
        ApiContext $context,
        ServedClass $target,
        string $address,
        string $relation,
        bool $isMultiple
    ): array {
        $uploaderClass = $target->getUploaderClass();
        $uploader = $uploaderClass ? Injector::inst()->get($uploaderClass) : null;
        $extensions = $field->hasMethod('getAllowedExtensions') ? $field->getAllowedExtensions() : [];
        $folder = $field->hasMethod('findUploadFolder') ? $field->findUploadFolder() : null;
        $maxFiles = $field->hasMethod('getAllowedMaxFileNumber') ? (int) $field->getAllowedMaxFileNumber() : 0;
        $picker = [
            'kind' => 'upload',
            'multiple' => $isMultiple,
            'list' => $target->getLink(),
            'upload' => $uploader
                ? $uploader->getFieldUploadLink($target->getLink(), $this->createPickerContext($context, $address, $relation))
                : $target->getLink(),
            // array_values(), because a list with a gap is a JSON object
            'extensions' => array_values(array_map('strtolower', $extensions)),
            'folder' => $folder ? (int) $folder->ID : 0,
            'canUpload' => !$field->hasMethod('getUploadEnabled') || $field->getUploadEnabled(),
            // The field's validation reads 0 as no limit
            'maxFiles' => $maxFiles ?: null,
            'selected' => $this->readSelected($context->getRecord(), $relation, $isMultiple, $isMultiple),
        ];
        $isAttachable = !$field->hasMethod('getAttachEnabled') || $field->getAttachEnabled();
        $chooser = $isAttachable ? $uploader?->getChooserClass($context->getMember()) : null;
        if ($chooser !== null) {
            $picker['chooser'] = $chooser;
        }
        return $picker;
    }

    /**
     * The relation a field is named after, as Foo or FooID, and its target class.
     *
     * @return array{string, string|null}
     */
    private function findRelationTarget(DataObject $record, string $name): array
    {
        $found = RelationResolver::singleton()->findTarget($record, $name);
        return $found ? [$found[0], $found[2]] : [$name, null];
    }

    /**
     * @return array<array{ID: int, Title: string}>
     */
    private function readSelected(DataObject $record, string $relation, bool $isMultiple, bool $isViewableOnly = false): array
    {
        if (!$record->isInDB() || !$record->hasMethod($relation)) {
            return [];
        }
        $items = $isMultiple ? $record->$relation() : [$record->$relation()];
        $selected = [];
        foreach ($items as $item) {
            if ($item->isInDB() && (!$isViewableOnly || $item->canView())) {
                $selected[] = ['ID' => (int) $item->ID, 'Title' => (string) $item->getTitle()];
            }
        }
        return $selected;
    }

    /**
     * The picker holds the candidates and the selected titles, so a tag field's own option keys go from the field.
     */
    private function markListPickers(array $fields, array $pickers): array
    {
        foreach ($fields as $index => $field) {
            if (isset($field['children'])) {
                $field['children'] = $this->markListPickers($field['children'], $pickers);
            } elseif (isset($pickers[$field['name'] ?? ''])) {
                $picker = $pickers[$field['name']];
                $field['component'] = $picker['component'];
                $field['componentFile'] = ComponentRegistry::singleton()->resolveClass(ServedSchemaFactory::PICKER_CLASSES[$picker['component']]);
                if ($picker['isTag']) {
                    unset($field['data']['options'], $field['data']['optionUrl'], $field['data']['creatable'], $field['data']['value']);
                }
                $field['data']['picker'] = $picker['picker'];
                if (isset($picker['picker']['operation'])) {
                    $field['readOnly'] = false;
                }
            }
            $fields[$index] = $field;
        }
        return $fields;
    }

    /**
     * The picker holds the selected titles, so the field's own option keys and value objects go from the state.
     */
    private function cleanPickerStates(array $states, array $pickers): array
    {
        foreach ($states as $index => $state) {
            $picker = $pickers[$state['name']] ?? null;
            if (!$picker) {
                continue;
            }
            if ($picker['isTag']) {
                unset($state['data']['options'], $state['data']['optionUrl'], $state['data']['creatable']);
            }
            if ($picker['component'] === 'ApiUploadPicker') {
                // The client reads what it shows of a file from the file resource
                unset($state['data']['files']);
            }
            if ($picker['component'] === 'ApiTreePicker') {
                unset($state['data']['valueObject'], $state['data']['valueObjects']);
            }
            if (isset($picker['value'])) {
                $state['value'] = $picker['value'];
            }
            $states[$index] = $state;
        }
        return $states;
    }

    private function prepareStates(array $states, array $keysByID, array $clashes, array $values, Form $form): array
    {
        $literals = [];
        $form->Fields()->recursiveWalk(function ($field) use (&$literals) {
            // These fields cast their value as HTML; any other subclass keeps its own value form
            $htmlClasses = [HTMLReadonlyField::class, HTMLEditorField_Readonly::class];
            if ($field instanceof LiteralField || in_array(get_class($field), $htmlClasses, true)) {
                $literals[$field->ID()] = true;
            }
        });
        $seen = [];
        foreach ($states as $index => $state) {
            $state = $this->stripUrls($state, false);
            $extras = array_diff_key($state, array_flip(ServedSchemaFactory::STATE_KEYS));
            $state = array_diff_key($state, $extras);
            $state['data'] = $this->stripUrls($extras + ($state['data'] ?? []));
            $state['name'] = preg_replace('/\[\]$/', '', $state['name'] ?? '');
            $id = $state['id'] ?? '';
            // The structural entry comes before its children, so the first entry with the ID is the group
            if (isset($clashes[$id]) && !isset($seen[$id])) {
                $seen[$id] = true;
                $state['id'] = $id . '_Group';
            } elseif (isset($literals[$id])) {
                $state['value'] = ['html' => (string) $state['value']];
            } elseif (isset($keysByID[$id])) {
                $state['name'] = $keysByID[$id];
                if (array_key_exists($keysByID[$id], $values)) {
                    $state['value'] = $values[$keysByID[$id]];
                }
            }
            $states[$index] = $state;
        }
        return $states;
    }

    /**
     * Removes each key that is a field action URL, and each string value that points into the form's field actions.
     * A field's own keys are tested by name only, because their values are the field's content.
     */
    private function stripUrls(array $data, bool $isByValue = true): array
    {
        foreach ($data as $key => $value) {
            $isUrlKey = is_string($key) && preg_match('/^url|(url|link|endpoint)$/i', $key);
            if ($isUrlKey || ($isByValue && is_string($value) && str_contains($value, '/field/'))) {
                unset($data[$key]);
            }
        }
        return $data;
    }

    /**
     * An empty PHP array encodes as a JSON list, where the contract has an object.
     */
    private function castEmptyObjects(array $schema): array
    {
        $schema['attributes'] = $this->stringAttributes($schema['attributes']) ?: new stdClass();
        $schema['data'] = $schema['data'] ?: new stdClass();
        $schema['fields'] = $this->castFields($schema['fields']);
        $schema['actions'] = $this->castFields($schema['actions']);
        return $schema;
    }

    private function castFields(array $fields): array
    {
        foreach ($fields as $index => $field) {
            $field['attributes'] = $field['attributes'] ?: new stdClass();
            $field['data'] = $field['data'] ?: new stdClass();
            if (isset($field['children'])) {
                $field['children'] = $this->castFields($field['children']);
            }
            $fields[$index] = $field;
        }
        return $fields;
    }
}
