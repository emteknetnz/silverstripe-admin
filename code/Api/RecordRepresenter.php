<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\Form;
use SilverStripe\Security\Member;
use SilverStripe\Security\Security;
use SilverStripe\Versioned\Versioned;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\FieldType\DBBoolean;
use SilverStripe\ORM\FieldType\DBForeignKey;
use SilverStripe\ORM\FieldType\DBInt;

/**
 * Represents a record as {ID, <model field values>, meta, links}, keyed by model field names.
 */
class RecordRepresenter
{
    use Injectable;

    public function represent(ApiContext $context, Form $form): array
    {
        $record = $context->getRecord();
        $data = ['ID' => (int) $record->ID] + $this->representValues($record, $form);
        $link = $context->getEntry()->getRecordLink($record);
        $query = $context->getVariant() ? '?variant=' . $context->getVariant() : '';
        $data['meta'] = $this->representMeta($context->getEntry(), $record, $context->getMember());
        $data['meta']['extensions'] = ComponentRegistry::singleton()->resolveExtensions(get_class($record));
        $data['meta']['slots'] = ComponentRegistry::singleton()->resolveSlots(get_class($record));
        $data['meta']['can']['edit'] = $context->canEdit();
        $data['meta']['can']['delete'] = $context->canDelete();
        $data['links'] = ['self' => $link . $query, 'schema' => $link . '/schema' . $query];
        return $data;
    }

    /**
     * The typed value of each form field that carries a value of the record, by API key. A has_one is its ID (0 when unset),
     * a many_many a list of IDs. A has_many is left out.
     *
     * @return array<string, mixed>
     */
    public function representValues(DataObject $record, Form $form): array
    {
        $schema = DataObject::getSchema();
        $class = get_class($record);
        $values = [];
        foreach (ApiFieldNames::singleton()->map($form) as $name => $key) {
            if ($key === 'ID') {
                continue;
            }
            if ($schema->fieldSpec($record, $key)) {
                $values[$key] = $this->readTypedValue($record, $key);
            } elseif ($schema->manyManyComponent($class, $name)) {
                $values[$key] = array_map('intval', $record->$name()->column('ID'));
            }
        }
        return $values;
    }

    /**
     * The light item of a list: ID, the summary field values that are database fields, meta and links.self.
     */
    public function representListItem(ServedClass $entry, DataObject $record): array
    {
        $data = ['ID' => $record->ID];
        foreach (array_keys($record->summaryFields()) as $name) {
            if ($name !== 'ID' && DataObject::getSchema()->fieldSpec($record, $name)) {
                $data[$name] = $this->readTypedValue($record, $name);
            }
        }
        $data['meta'] = $this->representMeta($entry, $record, Security::getCurrentUser());
        $size = $entry->getThumbnailSize();
        if ($size && $record->hasMethod('ThumbnailURL')) {
            // Generates the thumbnail file when it does not exist, the one write a GET makes
            $data['meta']['thumbnail'] = (string) $record->ThumbnailURL($size[0], $size[1]);
        }
        $data['links'] = ['self' => $entry->getRecordLink($record)];
        return $data;
    }

    /**
     * className, status (Versioned records), hasChildren (hierarchy resources) and a can flag per registered action.
     */
    private function representMeta(ServedClass $entry, DataObject $record, ?Member $member): array
    {
        $meta = ['className' => $record->ClassName, 'can' => []];
        if ($record->hasExtension(Versioned::class)) {
            $meta['status'] = $record->isOnDraftOnly() ? 'draft' : ($record->isModifiedOnDraft() ? 'modified' : 'published');
        }
        if ($entry->isHierarchy()) {
            $meta['hasChildren'] = DataObject::get($entry->getClassName())->filter($entry->getGroupField(), $record->ID)->exists();
        }
        foreach (ActionRegistry::singleton()->config()->get('actions') as $action) {
            if ($action['collection'] ?? false) {
                continue;
            }
            foreach ($action['classes'] as $className) {
                if ($record instanceof $className) {
                    $meta['can'][$action['name']] = (bool) $record->{$action['can']}($member);
                }
            }
        }
        return $meta;
    }

    private function readTypedValue(DataObject $record, string $name): mixed
    {
        $dbField = $record->dbObject($name);
        $value = $record->getField($name);
        if ($dbField instanceof DBForeignKey) {
            return (int) $value;
        }
        if ($dbField instanceof DBBoolean) {
            return (bool) $value;
        }
        return $dbField instanceof DBInt && $value !== null ? (int) $value : $value;
    }
}
