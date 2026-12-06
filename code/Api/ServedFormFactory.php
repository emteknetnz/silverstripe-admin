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
        $variant = $entry->getVariant($context->getVariant());
        if (isset($variant['factory'])) {
            // The factory's own fields and validator are used, its actions are not
            $form = Injector::inst()->get($variant['factory'])->getForm(
                $controller,
                $this->createFormName($context),
                ['Record' => $record]
            );
            $form->setActions(FieldList::create());
            return $this->finishForm($form, $context);
        }
        $fields = $variant ? $record->{$variant['method']}() : $record->getCMSFields();
        $form = Form::create(
            $controller,
            $this->createFormName($context),
            $fields,
            FieldList::create(),
            $record->getCMSCompositeValidator()
        );
        return $this->finishForm($form, $context);
    }

    private function finishForm(Form $form, ApiContext $context): Form
    {
        $record = $context->getRecord();
        $entry = $context->getEntry();
        $form->disableSecurityToken();
        $form->setFormAction($record->exists() ? $entry->getRecordLink($record) : $entry->getLink());
        $this->replaceUnsupportedFields($form->Fields());
        $this->replacePasswordFields($form->Fields());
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
