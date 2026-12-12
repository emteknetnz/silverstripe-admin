<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Core\Config\Configurable;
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
    use Configurable;
    use Injectable;

    /** Set to false to leave meta.ownedChanges out, because it costs queries per record. */
    private static bool $owned_changes = true;

    public function represent(ApiContext $context, Form $form): array
    {
        $record = $context->getRecord();
        $data = ['ID' => (int) $record->ID] + $this->representValues($record, $form);
        $link = $context->getEntry()->getRecordLink($record);
        $query = $context->getVariant() ? '?variant=' . $context->getVariant() : '';
        $data['meta'] = $this->representMeta($context->getEntry(), $record, $context->getMember());
        if ($context->getEntry()->isHierarchy()) {
            $data['meta']['ancestors'] = $this->representAncestors($record, $context->getMember());
        }
        $data['meta']['extensions'] = ComponentRegistry::singleton()->resolveExtensions(get_class($record));
        $data['meta']['slots'] = ComponentRegistry::singleton()->resolveSlots(get_class($record));
        $data['meta']['can']['edit'] = $context->canEdit();
        $data['meta']['can']['delete'] = $context->canDelete();
        $data['meta']['etag'] = $this->createEtag($context, $form);
        $data['links'] = ['self' => $link . $query, 'schema' => $link . '/schema' . $query];
        return $data;
    }

    /** Version is not used because it misses many_many saves, LastEdited because it has one-second resolution. */
    public function createEtag(ApiContext $context, Form $form): string
    {
        $record = $context->getRecord();
        return '"' . sha1(json_encode([$record->ClassName, (string) $record->ID, $this->representValues($record, $form)])) . '"';
    }

    /**
     * The typed value of each form field that carries a value of the record, by API key. A has_one is its ID (0 when unset),
     * a many_many a list of IDs. A has_many is left out, unless its field has getApiValue().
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
            } elseif ($schema->hasManyComponent($class, $name)) {
                $field = $form->Fields()->dataFieldByName($name);
                if ($field?->hasMethod('getApiValue')) {
                    $values[$key] = $field->getApiValue();
                }
            } elseif ($schema->manyManyComponent($class, $name)) {
                $values[$key] = array_map('intval', $record->$name()->column('ID'));
            }
        }
        return $values;
    }

    /**
     * The light item of a list: ID, the summary field values that are database fields, meta and links.self.
     */
    public function representListItem(ServedClass $entry, DataObject $record, array $batch = []): array
    {
        $data = ['ID' => $record->ID];
        foreach (array_keys($record->summaryFields()) as $name) {
            if ($name !== 'ID' && DataObject::getSchema()->fieldSpec($record, $name)) {
                $data[$name] = $this->readTypedValue($record, $name);
            }
        }
        $data['meta'] = $this->representMeta($entry, $record, Security::getCurrentUser(), $batch);
        $data['meta']['extensions'] = ComponentRegistry::singleton()->resolveExtensions(get_class($record));
        $size = $entry->getThumbnailSize();
        if ($size && $record->hasMethod('ThumbnailURL')) {
            // Generates the thumbnail file when it does not exist, the one write a GET makes
            $data['meta']['thumbnail'] = (string) $record->ThumbnailURL($size[0], $size[1]);
        }
        $data['links'] = ['self' => $entry->getRecordLink($record)];
        return $data;
    }

    /**
     * Reads for a page of list items what representListItem() would otherwise query per record: the version numbers that
     * status needs are cached for both stages, and hasChildren comes from one query for the whole page.
     *
     * @param DataObject[] $records
     * @return array{hasChildren?: array<int, bool>}
     */
    public function createListBatch(ServedClass $entry, array $records): array
    {
        $batch = [];
        if (!$records) {
            return $batch;
        }
        $ids = array_map(fn (DataObject $record) => $record->ID, $records);
        $className = $entry->getClassName();
        if ($className::singleton()->hasExtension(Versioned::class)) {
            Versioned::prepopulate_versionnumber_cache($className, Versioned::DRAFT, $ids);
            Versioned::prepopulate_versionnumber_cache($className, Versioned::LIVE, $ids);
        }
        if ($entry->isHierarchy()) {
            $parentIDs = DataObject::get($className)->filter($entry->getGroupField(), $ids)->sort(null)->columnUnique($entry->getGroupField());
            $batch['hasChildren'] = array_fill_keys($ids, false);
            foreach ($parentIDs as $parentID) {
                $batch['hasChildren'][$parentID] = true;
            }
        }
        return $batch;
    }

    /**
     * The viewable ancestors of a record from the root down, without the record itself, each as {ID, Title}.
     * An ancestor that the member cannot view is left out.
     *
     * @return array<int, array{ID: int, Title: string}>
     */
    public function representAncestors(DataObject $record, ?Member $member, bool $includeRecord = false): array
    {
        $chain = array_reverse($record->getAncestors($includeRecord)->toArray());
        $ancestors = [];
        foreach ($chain as $ancestor) {
            if ($ancestor->canView($member)) {
                $ancestors[] = ['ID' => (int) $ancestor->ID, 'Title' => $ancestor->Title];
            }
        }
        return $ancestors;
    }

    /**
     * className, status (Versioned records), ownedChanges (Versioned records that own others), hasChildren (hierarchy resources) and a can flag per registered action.
     * A record's extensions add their own keys through updateApiMeta().
     */
    private function representMeta(ServedClass $entry, DataObject $record, ?Member $member, array $batch = []): array
    {
        $meta = ['className' => $record->ClassName, 'can' => []];
        if ($record->hasExtension(Versioned::class)) {
            $meta['status'] = $record->isOnDraftOnly() ? 'draft' : ($record->isModifiedOnDraft() ? 'modified' : 'published');
        }
        if ($record->hasExtension(Versioned::class) && $this->config()->get('owned_changes') && $record->config()->get('owns')) {
            $meta['ownedChanges'] = (bool) $record->stagesDifferRecursive();
        }
        if ($entry->isHierarchy()) {
            $meta['hasChildren'] = $batch['hasChildren'][$record->ID]
                ?? DataObject::get($entry->getClassName())->filter($entry->getGroupField(), $record->ID)->exists();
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
        $record->extend('updateApiMeta', $meta, $member);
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
