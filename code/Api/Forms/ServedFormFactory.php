<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Forms;

use ReflectionProperty;
use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Records\ApiKeyMapper;
use SilverStripe\Admin\Api\Fields\LayoutEntryField;
use SilverStripe\Admin\Api\Fields\MemberGroupsField;
use SilverStripe\Admin\Api\Fields\PasswordEntryField;
use SilverStripe\Admin\Api\Fields\PermissionCodesField;
use SilverStripe\Admin\Api\Fields\RelationGridField;
use SilverStripe\Admin\Api\Fields\UnsupportedField;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\Operations\OperationRunner;
use SilverStripe\Admin\Api\Relations\RelationResolver;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Assets\File;
use SilverStripe\Control\Controller;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Forms\ConfirmedPasswordField;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\ListboxField;
use SilverStripe\Forms\PasswordField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;
use SilverStripe\Security\PermissionCheckboxSetField;

/**
 * Builds the record's own form (content, or a variant such as settings) for the current user. A variant names a model
 * method that builds the fields, or a form factory, one for all classes or one by class, whose form is used with its own
 * fields and validator but not its actions. A variant's read_only lists the fields that its form serves read-only, and a record's
 * updateApiFormFields() hook may change the fields.
 */
class ServedFormFactory
{
    use Injectable;

    public function createForm(ApiContext $context, RequestHandler $requestHandler): Form
    {
        $record = $context->getRecord();
        $entry = $context->getEntry();
        $factoryForm = $this->createFactoryForm($context, $requestHandler);
        $form = Form::create(
            $requestHandler,
            $this->createFormName($context),
            $this->createFields($context, $factoryForm),
            FieldList::create(),
            $factoryForm ? $factoryForm->getValidator() : $record->getCMSCompositeValidator()
        );
        $form->disableSecurityToken();
        $form->setFormAction($record->isInDB() ? $entry->getRecordLink($record) : $entry->getLink());
        $form->loadDataFrom($record);
        $this->loadHasOneIDs($form, $record);
        // A new record has passed canCreate(), so its form is always editable
        if ($record->isInDB() && !$context->canEdit()) {
            $showWhen = $this->readShowWhen($form->Fields());
            $form->makeReadonly();
            // No field of this form is writable, whatever the read_only list locked
            $context->setLockedFieldNames([]);
            $this->restoreShowWhen($form->Fields(), $showWhen);
        }
        return $form;
    }

    /**
     * The API keys of the model fields of a record's form that are present and writable
     *
     * @param string[] $lockedNames Form field names that count as writable although the form serves them locked
     * @return string[]
     */
    public function findWritableKeys(Form $form, array $lockedNames = []): array
    {
        $map = ApiKeyMapper::singleton()->map($form);
        $keys = [];
        foreach ($form->Fields()->getDataFields(true) as $field) {
            $name = preg_replace('/\[\]$/', '', $field->getName());
            $isWritable = in_array($name, $lockedNames, true) || !$field->isReadonly() && !$field->isDisabled();
            if (isset($map[$name]) && !$field instanceof GridField && $isWritable) {
                $keys[] = $map[$name];
            }
        }
        return $keys;
    }

    /**
     * The writable keys of a form that was built for the context. Null when the record has to be asked: another entry
     * serves its class, or its model has its own getApiWritableFields()
     *
     * @param string[] $lockedNames As in findWritableKeys()
     * @return string[]|null
     */
    public function findContextWritableKeys(Form $form, ApiContext $context, array $lockedNames = []): ?array
    {
        $record = $context->getRecord();
        $entry = ResourceRegistry::singleton()->findForClass($record::class);
        // False for the method of WritableFieldsExtension, so true only when the model defines its own
        if ($entry?->getClassName() !== $context->getEntry()->getClassName() || method_exists($record, 'getApiWritableFields')) {
            return null;
        }
        return $this->findWritableKeys($form, $lockedNames);
    }

    /**
     * Field IDs are built from the form name, so two forms on one screen never share an ID.
     */
    public function createFormName(ApiContext $context): string
    {
        $record = $context->getRecord();
        return 'ApiForm_' . $context->getEntry()->getResourceName() . '_' . ($record->isInDB() ? $record->ID : 'new');
    }

    /**
     * A field named after a has_one, such as a searchable dropdown named Owner, gets the related object from
     * loadDataFrom(), which no select field reads as a value. The value of such a field is the ID, as a write names it.
     */
    private function loadHasOneIDs(Form $form, DataObject $record): void
    {
        $schema = DataObject::getSchema();
        foreach ($form->Fields()->dataFields() as $field) {
            $name = $field->getName();
            if (!$schema->fieldSpec($record, $name) && $schema->hasOneComponent($record::class, $name)) {
                $field->setValue((int) $record->{$name . 'ID'});
            }
        }
    }

    /**
     * The fields of the form for the record's variant, with each field the schema cannot serve as it is replaced:
     * a grid over a served relation by a relation grid field, a layout field by its entry, a field with no schema
     * form by an unsupported field, and a password field is left out, except that a saved member's gets a password entry. The representation reads these fields too, so it
     * holds no key for a grid.
     */
    public function createFields(ApiContext $context, ?Form $factoryForm = null): FieldList
    {
        $record = $context->getRecord();
        $fields = $this->createRawFields($context, $factoryForm);
        $this->replaceMemberPasswordField($fields, $context);
        $this->removePasswordFields($fields);
        $this->replacePermissionFields($fields, $record);
        $this->removeMemberPermissions($fields, $record);
        $this->replaceMemberGroupsField($fields, $record);
        $this->replaceRelationGrids($fields, $context);
        $this->replaceLayoutFields($fields, $context);
        $this->prepareUploadFields($fields, $record);
        $this->replaceUnsupportedFields($fields, $record);
        return $fields;
    }

    /**
     * The fields as the model builds them for the variant, before any field is replaced. The relation routes read the
     * grid names from them.
     *
     * @param Form|null $factoryForm The form of the variant's factory when the caller has built it, else it is built here
     */
    public function createRawFields(ApiContext $context, ?Form $factoryForm = null): FieldList
    {
        $record = $context->getRecord();
        $variant = $context->getEntry()->getVariant($context->getVariant());
        $factoryForm ??= $this->createFactoryForm($context, Controller::curr());
        if ($factoryForm) {
            $fields = $factoryForm->Fields();
        } else {
            $fields = $variant ? $record->{$variant['method']}() : $record->getCMSFields();
        }
        $member = $context->getMember();
        $variantName = $context->getVariant();
        if (!$factoryForm) {
            // A hook may call setSchemaData(), which some fields, such as a tree dropdown, answer only with a form
            Form::create(Controller::curr(), $this->createFormName($context), $fields)->setFormAction($context->getEntry()->getLink());
        }
        $record->extend('updateApiFormFields', $fields, $member, $variantName);
        $showWhen = $this->readShowWhen($fields);
        $lockedNames = [];
        foreach ($context->isReadOnlyListIgnored() ? [] : ($variant['read_only'] ?? []) as $name) {
            $field = $fields->dataFieldByName($name);
            if (!$field) {
                continue;
            }
            if (!$field->isReadonly() && !$field->isDisabled()) {
                $lockedNames[] = $name;
            }
            $fields->makeFieldReadonly($name);
        }
        $context->setLockedFieldNames($lockedNames);
        $this->restoreShowWhen($fields, $showWhen);
        return $fields;
    }

    /**
     * A read-only copy drops what setSchemaData() gave, so data.showWhen is read before and restored after
     *
     * @return array<string, array{field: string, values: string[]}> data.showWhen by field name
     */
    private function readShowWhen(FieldList $fields): array
    {
        // getSchemaData() would also build the defaults of every field, which can query
        $property = new ReflectionProperty(FormField::class, 'schemaData');
        $found = [];
        // Not dataFields(), which caches a list that a later replaceField() in a composite does not clear
        $fields->recursiveWalk(function (FormField $field) use ($property, &$found) {
            $showWhen = $property->getValue($field)['data']['showWhen'] ?? null;
            if ($showWhen !== null) {
                $found[$field->getName()] = $showWhen;
            }
        });
        return $found;
    }

    /**
     * Writes only to a field that lost the key, because setSchemaData() replaces the whole of the custom data
     *
     * @param array<string, array{field: string, values: string[]}> $showWhenByName From readShowWhen()
     */
    private function restoreShowWhen(FieldList $fields, array $showWhenByName): void
    {
        $property = new ReflectionProperty(FormField::class, 'schemaData');
        $fields->recursiveWalk(function (FormField $field) use ($property, $showWhenByName) {
            $showWhen = $showWhenByName[$field->getName()] ?? null;
            $data = $property->getValue($field)['data'] ?? [];
            if ($showWhen !== null && !isset($data['showWhen'])) {
                $field->setSchemaData(['data' => $data + ['showWhen' => $showWhen]]);
            }
        });
    }

    /**
     * The form of the factory that the variant names, with the record and the form name, or null when the variant has
     * no factory.
     */
    private function createFactoryForm(ApiContext $context, RequestHandler $requestHandler): ?Form
    {
        $factory = $context->getEntry()->findFactoryClass($context->getVariant(), $context->getRecord()::class);
        if ($factory === null) {
            return null;
        }
        return Injector::inst()->get($factory)->getForm(
            $requestHandler,
            $this->createFormName($context),
            ['Record' => $context->getRecord()]
        );
    }

    /**
     * The ConfirmedPasswordField named Password of a saved member becomes an entry that names the operation its button
     * runs, where the user may run one, and the form then has no RequiresPasswordChangeOnNextLogin field. Any other member form has no entry, and removePasswordFields() drops the field.
     */
    private function replaceMemberPasswordField(FieldList $fields, ApiContext $context): void
    {
        $record = $context->getRecord();
        if (!$record instanceof Member || !$record->isInDB() || !$context->canEdit()) {
            return;
        }
        $member = $context->getMember();
        if ((string) $record->ID === (string) $member->ID) {
            $operation = 'change-password';
        } else {
            $definition = OperationRegistry::singleton()->findRecordOperation('set-password', $record::class);
            if (!$definition || !OperationRunner::singleton()->isAllowed($context->getEntry(), $definition, $record, $member)) {
                return;
            }
            $operation = 'set-password';
        }
        $found = $this->collectFields(
            $fields,
            fn (FormField $field) => $field instanceof ConfirmedPasswordField && $field->getName() === 'Password'
        );
        foreach ($found as $field) {
            $this->replaceField($field, PasswordEntryField::createFrom($field, $operation));
        }
        // The set-password operation has its own require-change checkbox, so the model's is left out
        if ($found) {
            $fields->removeByName('RequiresPasswordChangeOnNextLogin');
        }
    }

    /**
     * A record never carries a password or its hash. The password operations change it ("security-admin.md" -> "Passwords").
     */
    private function removePasswordFields(FieldList $fields): void
    {
        $passwords = $this->collectFields(
            $fields,
            fn (FormField $field) => $field instanceof PasswordField || $field instanceof ConfirmedPasswordField
        );
        foreach ($passwords as $field) {
            $field->getContainerFieldList()?->remove($field);
        }
    }

    /**
     * A permission field over a has_many of the record, such as a group's Permissions or a role's Codes, becomes a
     * field of codes. A member's field of the same class holds no relation of the member and is left as it is.
     */
    private function replacePermissionFields(FieldList $fields, DataObject $record): void
    {
        $permissionFields = $this->collectFields(
            $fields,
            fn (FormField $field) => $field instanceof PermissionCheckboxSetField
                && !$field instanceof PermissionCodesField
                && DataObject::getSchema()->hasManyComponent($record::class, $field->getName())
        );
        foreach ($permissionFields as $field) {
            /** @var PermissionCheckboxSetField $field */
            $this->replaceField($field, PermissionCodesField::createFrom($field, $record));
        }
    }

    /**
     * A member form has a read-only list of the permissions it inherits, with no schema form. It carries nothing to
     * write and the groups hold the same facts, so the form leaves it, and its tab, out.
     */
    private function removeMemberPermissions(FieldList $fields, DataObject $record): void
    {
        if ($record instanceof Member) {
            $fields->removeByName('Permissions');
        }
    }

    /**
     * A member form offers DirectGroups, which the API names Groups.
     */
    private function replaceMemberGroupsField(FieldList $fields, DataObject $record): void
    {
        if (!$record instanceof Member) {
            return;
        }
        // Not dataFieldByName(), whose flattened list is cached on the root and would miss the replacement
        $found = $this->collectFields(
            $fields,
            fn (FormField $field) => $field instanceof ListboxField && $field->getName() === 'DirectGroups'
        );
        foreach ($found as $field) {
            /** @var ListboxField $field */
            $this->replaceField($field, MemberGroupsField::createFrom($field, $record));
        }
    }

    /**
     * A grid over a has_many or many_many whose child class is served becomes a relation grid field in the same
     * container at the same position. Any other grid is left for replaceUnsupportedFields() to remove.
     */
    private function replaceRelationGrids(FieldList $fields, ApiContext $context): void
    {
        $record = $context->getRecord();
        if (!$record->isInDB()) {
            return;
        }
        foreach ($this->collectFields($fields, fn (FormField $field) => $field instanceof GridField) as $grid) {
            /** @var GridField $grid */
            $child = RelationResolver::singleton()->findChildEntry($record, $grid->getName());
            if ($child) {
                [$kind, $childEntry] = $child;
                $this->replaceField($grid, RelationGridField::createFrom($grid, $context, $childEntry, $kind));
            }
        }
    }

    /**
     * A field with getApiLayoutEntry() becomes a layout entry, or is left out when it answers [] for the user.
     */
    private function replaceLayoutFields(FieldList $fields, ApiContext $context): void
    {
        $layoutFields = $this->collectFields($fields, fn (FormField $field) => $field->hasMethod('getApiLayoutEntry'));
        foreach ($layoutFields as $field) {
            $layout = $field->getApiLayoutEntry($context->getMember());
            if ($layout) {
                $this->replaceField($field, LayoutEntryField::createFrom($field, $layout));
            } else {
                $field->getContainerFieldList()?->remove($field);
            }
        }
    }

    /**
     * Gives each upload field, nested ones included, the record.
     */
    private function prepareUploadFields(FieldList $fields, DataObject $record): void
    {
        $fields->recursiveWalk(function (FormField $field) use ($record) {
            if (!$field->hasMethod('getIsMultiUpload')) {
                return;
            }
            // The field guesses single or many from its record, which a field outside a form does not have
            $field->setRecord($record);
        });
    }

    /**
     * A field with a value and no schema form, or a many-file upload field that is no picker, is served as unsupported. Any other field with no schema form,
     * such as a grid with no relation, holds no value and is left out.
     */
    private function replaceUnsupportedFields(FieldList $fields, DataObject $record): void
    {
        $unsupported = $this->collectFields(
            $fields,
            fn (FormField $field) => (!$field->getSchemaDataType() && !$field->getSchemaComponent())
                || $this->isManyFileUploadField($field, $record)
        );
        foreach ($unsupported as $field) {
            if ($field instanceof GridField || !$field->hasData()) {
                $field->getContainerFieldList()?->remove($field);
            } else {
                $this->replaceField(
                    $field,
                    UnsupportedField::create($field->getName(), $field->Title(), $field->getValue())
                        ->setOriginalClassName($field::class)
                        ->setOriginalField($field)
                );
            }
        }
    }

    /**
     * An upload field that holds many files and is no picker: only one over a many_many of a served file class is one.
     */
    private function isManyFileUploadField(FormField $field, DataObject $record): bool
    {
        if (!$field->hasMethod('getIsMultiUpload') || !$field->getIsMultiUpload()) {
            return false;
        }
        $class = DataObject::getSchema()->manyManyComponent($record::class, $field->getName())['childClass'] ?? null;
        return !$class || !is_a($class, File::class, true) || !ResourceRegistry::singleton()->findListableForClass($class);
    }

    /**
     * Fields are collected before the list changes, because a change re-parents fields.
     *
     * @return FormField[]
     */
    private function collectFields(FieldList $fields, callable $test): array
    {
        $found = [];
        $fields->recursiveWalk(function (FormField $field) use (&$found, $test) {
            if ($test($field)) {
                $found[] = $field;
            }
        });
        return $found;
    }

    private function replaceField(FormField $field, FormField $replacement): void
    {
        $field->getContainerFieldList()?->replaceField($field->getName(), $replacement, false);
    }
}
