<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\Controller;
use SilverStripe\Core\Extension;
use SilverStripe\Forms\GridField\GridField;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * The default getApiWritableFields(): the model fields that are present and writable in the record's form for the member.
 * A model that defines the method itself wins, because an extension method is only called when the class has none.
 *
 * @extends Extension<DataObject>
 */
class WritableFieldsExtension extends Extension
{
    /**
     * @param string $variant The form variant, '' for the content form
     * @param ServedClass|null $entry The served class, found by the record's class when it is not given
     * @return string[]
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
        $names = [];
        foreach ($form->Fields()->dataFields() as $name => $field) {
            if ($field instanceof GridField
                || $field->isReadonly()
                || $field->isDisabled()
                || !($schema->fieldSpec($record, $name) || $schema->manyManyComponent($record::class, $name))
            ) {
                continue;
            }
            $names[] = $name;
        }
        return $names;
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
