<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\Api\Operations\OperationRegistry;
use SilverStripe\Admin\Api\Operations\OperationRunner;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\ComponentRegistry;
use SilverStripe\Core\Config\Configurable;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\FieldList;
use SilverStripe\Forms\HTMLEditor\HTMLEditorField;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\FieldType\DBBoolean;
use SilverStripe\ORM\FieldType\DBComposite;
use SilverStripe\ORM\FieldType\DBDecimal;
use SilverStripe\ORM\FieldType\DBField;
use SilverStripe\ORM\FieldType\DBFloat;
use SilverStripe\ORM\FieldType\DBHTMLText;
use SilverStripe\ORM\FieldType\DBInt;
use SilverStripe\Security\Member;
use SilverStripe\Versioned\Versioned;
use stdClass;

/**
 * Represents a record as {ID, <model field values>, meta, links}, keyed by model field names.
 */
class RecordRepresenter
{
    use Configurable;
    use Injectable;

    /**
     * Set to true to put meta.ownedChanges on list rows. The single record always has it.
     */
    private static bool $owned_changes = false;

    /**
     * @return array<string, mixed>
     */
    public function represent(ApiContext $context): array
    {
        $record = $context->getRecord();
        $fields = ServedFormFactory::singleton()->createFields($context);
        $values = $this->representValues($record, $fields);
        $link = $context->getEntry()->getRecordLink($record);
        $query = $context->getVariant() === '' ? '' : '?variant=' . $context->getVariant();
        $meta = $this->representMeta($context);
        $meta['etag'] = $this->createEtag($record, $values);
        return ['ID' => (int) $record->ID] + $this->refreshValues($record, $fields, $values) + [
            'meta' => $meta,
            'links' => ['self' => $link . $query, 'schema' => $link . '/schema' . $query],
        ];
    }

    /**
     * The full representation of the record of the context, reloaded, so it shows what was stored.
     *
     * @return array<string, mixed>
     */
    public function representWritten(ApiContext $context): array
    {
        $written = $context->getRecord();
        $reloaded = ApiContext::create(
            $context->getMember(),
            $context->getEntry(),
            DataObject::get_by_id($context->getEntry()->getClassName(), $written->ID),
            false,
            $context->getVariant()
        );
        return $this->represent($reloaded);
    }

    /**
     * The light item of a list: ID, the list key values, meta and links.self.
     *
     * @return array<string, mixed>
     */
    public function representListItem(ServedClass $entry, DataObject $record, Member $member, bool $isLive): array
    {
        $data = ['ID' => (int) $record->ID];
        foreach ($entry->getListFields() as $name) {
            if ($name !== 'ID') {
                $data[$name] = $this->readListValue($record, $name);
            }
        }
        $context = ApiContext::create($member, $entry, $record, $isLive);
        $data['meta'] = $this->representMeta($context, true);
        // A record adds the keys that only a row of a list has, such as the thumbnail of a file
        $record->extend('updateApiListMeta', $data['meta'], $member);
        $data['links'] = ['self' => $entry->getRecordLink($record)];
        return $data;
    }

    /**
     * Reads for a page of list items what representListItem() would otherwise query per record: the version numbers
     * that status needs, for both stages, and what the model's onPrepareApiListPage() hook reads for the page.
     *
     * @param DataObject[] $records
     */
    public function prepareListPage(ServedClass $entry, array $records, Member $member): void
    {
        if (!$records) {
            return;
        }
        $className = $entry->getClassName();
        $singleton = $className::singleton();
        if ($singleton->hasExtension(Versioned::class)) {
            $ids = array_map(fn (DataObject $record) => $record->ID, $records);
            Versioned::prepopulate_versionnumber_cache($className, Versioned::DRAFT, $ids);
            Versioned::prepopulate_versionnumber_cache($className, Versioned::LIVE, $ids);
        }
        $singleton->extend('onPrepareApiListPage', $records, $member);
    }

    /**
     * Version is not used because it misses many_many saves, LastEdited because it has one-second resolution.
     *
     * @param array<string, mixed> $values The values of one variant, from representValues()
     */
    public function createEtag(DataObject $record, array $values): string
    {
        return '"' . sha1(json_encode([$record->ClassName, (string) $record->ID, $values])) . '"';
    }

    /**
     * The typed value of each form field that carries a value of the record, by model key. A has_one is its ID
     * (0 when unset), a many_many a list of IDs, a composite one object. A field with getApiValue() gives its own value. A has_many and a
     * field with no value are left out.
     *
     * @return array<string, mixed>
     */
    public function representValues(DataObject $record, FieldList $fields): array
    {
        $schema = DataObject::getSchema();
        $values = [];
        foreach ($fields->getDataFields(true) as $field) {
            $name = preg_replace('/\[\]$/', '', $field->getName());
            if ($name === 'ID') {
                continue;
            }
            if ($field->hasMethod('getApiValue')) {
                $values[$name] = $field->getApiValue();
            } elseif ($schema->fieldSpec($record, $name)) {
                $values[$name] = $this->readTypedValue($record->dbObject($name));
            } elseif ($schema->hasOneComponent($record::class, $name)) {
                $values[$name . 'ID'] = (int) $record->{$name . 'ID'};
            } elseif ($schema->manyManyComponent($record::class, $name)) {
                $values[$name] = array_map('intval', $record->$name()->column('ID'));
            }
        }
        return $values;
    }

    /**
     * The values to send for those of representValues(), where each image of an HTML editor has its present address.
     * The etag is made from the stored values, not from these.
     *
     * @param array<string, mixed> $values
     * @return array<string, mixed>
     */
    public function refreshValues(DataObject $record, FieldList $fields, array $values): array
    {
        foreach ($fields->getDataFields(true) as $field) {
            $name = $field->getName();
            if ($field instanceof HTMLEditorField && !$field->isReadonly() && is_string($values[$name] ?? null)) {
                $values[$name] = ImageSourceRefresher::singleton()->refresh($values[$name]);
            }
        }
        return $values;
    }

    /**
     * @return array<string, mixed>
     */
    private function representMeta(ApiContext $context, bool $isListRow = false): array
    {
        $record = $context->getRecord();
        $meta = [
            'className' => $record->ClassName,
            'can' => ['edit' => $context->canEdit(), 'delete' => $context->canDelete()],
        ];
        $meta['title'] = (string) $record->getTitle();
        $runner = OperationRunner::singleton();
        foreach (OperationRegistry::singleton()->findRecordOperationsFor($record::class) as $definition) {
            $meta['can'][$definition->getName()] = !$context->isLive() && $runner->isAllowed($context->getEntry(), $definition, $record, $context->getMember());
        }
        if ($record->hasExtension(Versioned::class) && $record->hasStages()) {
            $meta['status'] = $record->isOnDraftOnly() ? 'draft' : ($record->isModifiedOnDraft() ? 'modified' : 'published');
            if ((!$isListRow || $this->config()->get('owned_changes')) && $this->isOwner($record)) {
                $meta['ownedChanges'] = $record->stagesDifferRecursive();
            }
            if (!$isListRow && $record->isInDB()) {
                $meta['versioned'] = $this->createVersionedMeta($record);
            }
        }
        $member = $context->getMember();
        if (!$isListRow && !$context->isLive()) {
            $confirm = $this->createConfirmMessages($record, $member);
            if ($confirm) {
                $meta['confirm'] = $confirm;
            }
        }
        if (!$isListRow && $context->getEntry()->isHierarchy() && $record->isInDB()) {
            $hierarchy = HierarchyResolver::singleton();
            $meta['hasChildren'] = in_array((int) $record->ID, $hierarchy->findParentIDsWithChildren($context->getEntry(), [$record->ID]), true);
            $meta['ancestors'] = $hierarchy->findAncestors($record, $member, false);
        }
        $registry = ComponentRegistry::singleton();
        $meta['extensions'] = $registry->resolveExtensions($record::class);
        $componentFile = $registry->resolveClass($record::class);
        if ($componentFile !== null) {
            $meta['componentFile'] = $componentFile;
        }
        if (!$isListRow) {
            $meta['slots'] = $registry->resolveSlots($record::class) ?: new stdClass();
        }
        // A record's extensions add their own keys, and may give a row less than a record
        $record->extend('updateApiMeta', $meta, $member, $isListRow);
        return $meta;
    }

    /**
     * @return array{lastEdited: string, lastPublished: ?string, liveVersion: ?int}
     */
    private function createVersionedMeta(DataObject $record): array
    {
        // By the base class, because the live row may still have the class that the draft had before
        $baseClass = DataObject::getSchema()->baseDataClass($record);
        $live = Versioned::get_by_stage($baseClass, Versioned::LIVE)->byID($record->ID);
        return [
            'lastEdited' => (string) $record->LastEdited,
            'lastPublished' => $live ? (string) $live->LastEdited : null,
            'liveVersion' => $live ? (int) $live->Version : null,
        ];
    }

    /**
     * The message of each operation that has a confirm method and gives one for this record and user.
     *
     * @return array<string, string>
     */
    private function createConfirmMessages(DataObject $record, Member $member): array
    {
        $messages = [];
        foreach (OperationRegistry::singleton()->findRecordOperationsFor($record::class) as $definition) {
            $method = $definition->getConfirm();
            $message = $method === null ? null : $record->$method($member);
            if ($message !== null) {
                $messages[$definition->getName()] = (string) $message;
            }
        }
        return $messages;
    }

    /**
     * FileLinkTracking gives every record the owned relation FileTracking, which holds nothing unless the record has HTML.
     */
    private function isOwner(DataObject $record): bool
    {
        foreach ($record->config()->get('owns') ?? [] as $relation) {
            if ($relation !== 'FileTracking' || $this->hasHtmlField($record)) {
                return true;
            }
        }
        return false;
    }

    private function hasHtmlField(DataObject $record): bool
    {
        foreach (array_keys(DataObject::getSchema()->fieldSpecs($record::class)) as $name) {
            if ($record->dbObject($name) instanceof DBHTMLText) {
                return true;
            }
        }
        return false;
    }

    /**
     * A list key value is a string, number, boolean or null, and plain text.
     */
    public function readListValue(DataObject $record, string $name): mixed
    {
        if (DataObject::getSchema()->fieldSpec($record, $name)) {
            $field = $record->dbObject($name);
            if ($field instanceof DBHTMLText) {
                return $field->exists() ? $field->Plain() : null;
            }
            $value = $this->readTypedValue($field);
            return is_array($value) ? null : $value;
        }
        $value = $record->relField($name);
        return is_scalar($value) ? $value : null;
    }

    public function readTypedValue(DBField $field): mixed
    {
        if ($field instanceof DBComposite) {
            $value = [];
            foreach (array_keys($field->compositeDatabaseFields()) as $part) {
                $value[$part] = $this->readTypedValue($field->dbObject($part));
            }
            return $value;
        }
        $value = $field->getValue();
        return match (true) {
            $field instanceof DBBoolean => (bool) $value,
            $field instanceof DBInt => (int) $value,
            $field instanceof DBFloat, $field instanceof DBDecimal => (float) $value,
            default => $value,
        };
    }
}
