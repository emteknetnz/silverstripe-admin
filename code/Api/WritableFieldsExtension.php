<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\Controller;
use SilverStripe\Core\Extension;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * The default getApiWritableFields(): the API keys of the model fields that are present and writable in the record's form
 * for the member. A has_one field named by its relation (an upload or link field) is offered as <Relation>ID.
 * A model that defines the method itself wins, because an extension method is only called when the class has none.
 *
 * @extends Extension<DataObject>
 */
class WritableFieldsExtension extends Extension
{
    /**
     * @param string $variant The form variant, '' for the content form
     * @param ServedClass|null $entry The served class, found by the record's class when it is not given
     * @return string[] API keys
     */
    public function getApiWritableFields(Member $member, string $variant = '', ?ServedClass $entry = null): array
    {
        $record = $this->getOwner();
        $entry ??= $this->findEntry($record);
        if (!$entry) {
            return [];
        }
        $context = ApiContext::create($member, $entry, $record, $variant, false);
        $form = ServedFormFactory::singleton()->createForm($context, Controller::curr());
        $schema = DataObject::getSchema();
        $map = ApiFieldNames::singleton()->map($form);
        $keys = [];
        foreach ($form->Fields()->dataFields() as $name => $field) {
            $name = preg_replace('/\[\]$/', '', $name);
            if ($field instanceof GridField
                || $field->isReadonly()
                || $field->isDisabled()
                || !isset($map[$name])
                || !($field instanceof PermissionCodesField
                    || $schema->fieldSpec($record, $name)
                    || $schema->manyManyComponent($record::class, $name)
                    || $schema->hasOneComponent($record::class, $name))
            ) {
                continue;
            }
            $keys[] = $map[$name];
        }
        return $keys;
    }

    private function findEntry(DataObject $record): ?ServedClass
    {
        foreach (ResourceRegistry::singleton()->getServedClasses() as $entry) {
            if ($entry->isServedClassName($record::class)) {
                return $entry;
            }
        }
        return null;
    }
}
