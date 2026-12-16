<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\RequestHandler;
use SilverStripe\Core\Injector\Injectable;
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
 * Builds the record's own form (content, or a variant such as settings) for the current user.
 */
class ServedFormFactory
{
    use Injectable;

    public function createForm(ApiContext $context, RequestHandler $controller): Form
    {
        $record = $context->getRecord();
        $entry = $context->getEntry();
        $form = Form::create(
            $controller,
            $this->createFormName($context),
            $this->createFields($context),
            FieldList::create(),
            $record->getCMSCompositeValidator()
        );
        $form->disableSecurityToken();
        $form->setFormAction($record->exists() ? $entry->getRecordLink($record) : $entry->getLink());
        $form->loadDataFrom($record);
        $this->loadHasOneIDs($form, $record);
        // A new record has passed canCreate(), so its form is always editable
        if ($record->exists() && !$context->canEdit()) {
            $form->makeReadonly();
        }
        return $form;
    }

    /**
     * Field IDs are built from the form name, so two forms on one screen never share an ID.
     */
    public function createFormName(ApiContext $context): string
    {
        $record = $context->getRecord();
        return 'ApiForm_' . $context->getEntry()->getResourceName() . '_' . ($record->exists() ? $record->ID : 'new');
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
     * form by an unsupported field, and a password field is left out. The representation reads these fields too, so it
     * holds no key for a grid.
     */
    public function createFields(ApiContext $context): FieldList
    {
        $record = $context->getRecord();
        $variant = $context->getEntry()->getVariant($context->getVariant());
        $fields = $variant ? $record->{$variant['method']}() : $record->getCMSFields();
        $this->removePasswordFields($fields);
        $this->replacePermissionFields($fields, $record);
        $this->replaceMemberGroupsField($fields, $record);
        $this->replaceRelationGrids($fields, $context);
        $this->replaceLayoutFields($fields, $context);
        $this->replaceUnsupportedFields($fields);
        return $fields;
    }

    /**
     * A record never carries a password or its hash. The password actions change it ("security-admin.md" -> "Passwords").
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
        if (!$record->exists()) {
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
     * A field with a value and no schema form is served as unsupported. Any other field with no schema form,
     * such as a grid with no relation, holds no value and is left out.
     */
    private function replaceUnsupportedFields(FieldList $fields): void
    {
        $unsupported = $this->collectFields(
            $fields,
            fn (FormField $field) => !$field->getSchemaDataType() && !$field->getSchemaComponent()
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
