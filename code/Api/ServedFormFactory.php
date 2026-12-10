<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\RequestHandler;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\ConfirmedPasswordField;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\Forms\PasswordField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\PermissionCheckboxSetField;

/**
 * Builds the record's own form (content, or a variant such as settings) for the current user.
 */
class ServedFormFactory
{
    use Injectable;

    public function createForm(ApiContext $context, RequestHandler $controller): Form
    {
        return $this->createFormWithFieldNames($context, $controller)[0];
    }

    /**
     * The form and the names of every field it was built with, GridFields included, which the served form removes.
     * A relation route needs those names to know which relations the parent's form offers.
     *
     * @return array{Form, string[]}
     */
    public function createFormWithFieldNames(ApiContext $context, RequestHandler $controller): array
    {
        $record = $context->getRecord();
        $entry = $context->getEntry();
        $variant = $entry->getVariant($context->getVariant());
        if (isset($variant['factory'])) {
            // The factory's own fields and validator are used, its actions are not
            $form = Injector::inst()->get($variant['factory'])->getForm(
                $controller,
                $this->createFormName($context),
                ['Record' => $record]
            );
            $form->setActions(FieldList::create());
            $names = $this->collectFieldNames($form->Fields());
            return [$this->finishForm($form, $context), $names];
        }
        $fields = $variant ? $record->{$variant['method']}() : $record->getCMSFields();
        $form = Form::create(
            $controller,
            $this->createFormName($context),
            $fields,
            FieldList::create(),
            $record->getCMSCompositeValidator()
        );
        $names = $this->collectFieldNames($fields);
        return [$this->finishForm($form, $context), $names];
    }

    /**
     * Must run before finishForm(), which removes the GridFields.
     *
     * @return string[]
     */
    private function collectFieldNames(FieldList $fields): array
    {
        $names = [];
        $fields->recursiveWalk(function ($field) use (&$names) {
            $names[] = preg_replace('/\[\]$/', '', $field->getName());
        });
        return $names;
    }

    private function finishForm(Form $form, ApiContext $context): Form
    {
        $record = $context->getRecord();
        $entry = $context->getEntry();
        $form->disableSecurityToken();
        $form->setFormAction($record->exists() ? $entry->getRecordLink($record) : $entry->getLink());
        $this->replacePermissionFields($form->Fields(), $record);
        $this->replaceRelationGrids($form->Fields(), $context);
        $this->replaceUnsupportedFields($form->Fields());
        $this->replacePasswordFields($form->Fields());
        $record->extend('updateServedForm', $form, $context);
        $form->loadDataFrom($record);
        if (!$context->canEdit()) {
            $form->makeReadonly();
        }
        return $form;
    }

    public function createFormName(ApiContext $context): string
    {
        $record = $context->getRecord();
        return 'ApiForm_' . $context->getEntry()->getResourceName() . '_' . ($record->exists() ? $record->ID : 'new');
    }

    /**
     * A permission field over a has_many of the record, such as a group's Permissions, becomes a checkbox set.
     * A member's field of the same class holds no relation of the member and stays unsupported.
     */
    private function replacePermissionFields(FieldList $fields, DataObject $record): void
    {
        $permissionFields = [];
        $fields->recursiveWalk(function ($field) use (&$permissionFields, $record) {
            if ($field instanceof PermissionCheckboxSetField
                && !$field instanceof PermissionCodesField
                && DataObject::getSchema()->hasManyComponent($record::class, $field->getName())
            ) {
                $permissionFields[] = $field;
            }
        });
        foreach ($permissionFields as $field) {
            $field->getContainerFieldList()?->replaceField($field->getName(), PermissionCodesField::createFrom($field, $record));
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
        $grids = [];
        $fields->recursiveWalk(function ($field) use (&$grids) {
            if ($field instanceof GridField) {
                $grids[] = $field;
            }
        });
        $schema = DataObject::getSchema();
        $resolver = RelationResolver::singleton();
        foreach ($grids as $grid) {
            $name = $grid->getName();
            $kind = $schema->hasManyComponent($record::class, $name) ? 'has_many'
                : ($schema->manyManyComponent($record::class, $name) ? 'many_many' : null);
            $container = $grid->getContainerFieldList();
            if (!$kind || !$container) {
                continue;
            }
            try {
                [, $childEntry] = $resolver->resolve($context, $resolver->createSegment($name));
            } catch (ApiException) {
                continue;
            }
            // By name in the grid's own container, whose same-named sibling would be a pathological form
            $container->replaceField($name, RelationGridField::createFrom($grid, $context, $childEntry, $kind), false);
        }
    }

    /**
     * A password field becomes a secret placeholder, because no password action exists and its value is a hash.
     */
    private function replacePasswordFields(FieldList $fields): void
    {
        $passwords = [];
        $fields->recursiveWalk(function ($field) use (&$passwords) {
            if ($field instanceof PasswordField || $field instanceof ConfirmedPasswordField) {
                $passwords[] = $field;
            }
        });
        foreach ($passwords as $field) {
            $field->getContainerFieldList()?->replaceField(
                $field->getName(),
                UnsupportedField::create($field->getName(), $field->Title())
                    ->setOriginalClassName($field::class)
                    ->setIsSecret(true)
            );
        }
    }

    /**
     * Grids are relations, placed by their own endpoint later. A dataless field with no schema form is left out.
     * Fields are collected before changing the list because flattenFields() would re-parent them.
     */
    private function replaceUnsupportedFields(FieldList $fields): void
    {
        $unsupported = [];
        $fields->recursiveWalk(function ($field) use (&$unsupported) {
            if (!$field->getSchemaDataType() && !$field->getSchemaComponent() && !$field->hasMethod('getApiLayoutEntry')) {
                $unsupported[] = $field;
            }
        });
        foreach ($unsupported as $field) {
            $container = $field->getContainerFieldList();
            if (!$container) {
                continue;
            }
            if ($field instanceof GridField || !$field->hasData()) {
                $container->remove($field);
            } else {
                $container->replaceField(
                    $field->getName(),
                    UnsupportedField::create($field->getName(), $field->Title(), $field->getValue())
                        ->setOriginalClassName($field::class)
                );
            }
        }
    }
}
