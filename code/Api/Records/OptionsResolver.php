<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Admin\Api\ApiContext;
use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\Fields\UnsupportedField;
use SilverStripe\Admin\Api\Forms\ServedFormFactory;
use SilverStripe\Admin\Api\Relations\RelationResolver;
use SilverStripe\Admin\Api\ResourceRegistry;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\Dev\Probe\Probe;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\SelectField;
use SilverStripe\Model\List\SS_List;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObject;
use SilverStripe\Security\Member;

/**
 * The candidates of a picker: the records that the form of a context record offers for one of its relations. A list read
 * with a context answers them, and a save checks each relation ID it is sent against the same candidates.
 */
class OptionsResolver
{
    use Injectable;

    /**
     * Answers a list read that has a context. The target's own canView() and section code do not apply, because the
     * context record's form decides what is on offer.
     *
     * @return array{items: array<array{ID: int, Title: string}>, total: int, limit: int, offset: int}
     * @throws ApiException 400 for a malformed context, 403, 404 and 422 as "Picker options" defines
     */
    public function list(HTTPRequest $request, RequestHandler $requestHandler, string $module, string $resource, Member $member): array
    {
        $target = ResourceRegistry::singleton()->findByAddress($module, $resource);
        if (!$target) {
            throw $this->createNotFound();
        }
        $context = $this->readContext($request->getVar('context'));
        $isLive = RecordResolver::singleton()->forceStage($request);
        [$record, $field, $relation, $targetClass] = $this->resolveContextField($context, $target, $member, $isLive, $requestHandler);
        $isWritable = $field && $this->isWritable($field);
        $candidates = $isWritable ? $this->findCandidates($record, $field, $relation, $targetClass) : null;
        if (!$candidates) {
            throw $this->createForbidden();
        }
        return RecordLister::create()->listCandidates($request, $target, $candidates, $member, $this->readLabels($record, $field, $relation));
    }

    /**
     * The field that a context names, for a write through it.
     *
     * @param mixed $context The context of a request, as list() reads it
     * @param ServedClass $target The resource whose records the relation of the context must hold
     * @throws ApiException as list(), and 403 when the form has no such field or the member may not write it
     */
    public function findWritableField(mixed $context, ServedClass $target, Member $member, RequestHandler $requestHandler): FormField
    {
        $context = $this->readContext($context);
        [, $field] = $this->resolveContextField($context, $target, $member, false, $requestHandler);
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        $isAllowed = $field && ($this->isWritable($field) || Sabotage::isOn('upload-field-unchecked'));
        return $isAllowed ? $field : throw $this->createForbidden();
    }

    /**
     * Refuses a save that sends an ID of a relation key outside the candidates of its field. An ID that the record
     * already holds stays valid, and 0, null and an empty list send no ID.
     *
     * @param array<string, string> $map API key by form field name
     * @param array<string, mixed> $data The decoded JSON object
     * @throws ApiException 422 value_not_allowed with the key
     */
    public function checkIDsAllowed(ApiContext $context, Form $form, array $map, array $data): void
    {
        $record = $context->getRecord();
        foreach ($data as $key => $value) {
            $key = (string) $key;
            $found = RelationResolver::singleton()->findTarget($record, (string) array_search($key, $map, true));
            // A field that checks its own value, such as a list of permission codes, has no candidates
            if ($found && ApiKeyMapper::singleton()->findField($form, $map, $key)?->hasMethod('checkApiValue')) {
                continue;
            }
            if (!$found || ($found[1] === 'has_one' ? $found[0] . 'ID' : $found[0]) !== $key) {
                continue;
            }
            [$relation, $kind, $targetClass] = $found;
            $ids = $this->readIDs($value);
            if ($ids === null) {
                throw $this->createNotAllowed($key);
            }
            if (!$ids) {
                continue;
            }
            $field = $this->findRelationField($form, $relation, $kind);
            $new = array_values(array_diff($ids, $this->readHeldIDs($record, $relation, $kind)));
            // Looked up even with no new ID, because a field with no source refuses an ID the record holds
            $candidates = $field ? $this->findCandidates($record, $field, $relation, $targetClass, $new) : null;
            if (!$candidates) {
                throw $this->createNotAllowed($key);
            }
            if ($new && count($candidates->filter('ID', $new)->column('ID')) !== count($new)) {
                throw $this->createNotAllowed($key);
            }
        }
    }

    /**
     * The list of candidates of a relation, null when the model and the field have no source for it.
     *
     * @param int[]|null $ids The only IDs the caller asks about, which the field's source may narrow to
     */
    private function findCandidates(
        DataObject $record,
        FormField $field,
        string $relation,
        string $targetClass,
        ?array $ids = null
    ): ?DataList {
        $supplied = $record->hasMethod('getRelationCandidates') ? $record->getRelationCandidates($relation) : null;
        if ($supplied === null) {
            $supplied = $this->readFieldSource($field, $ids);
        }
        return $supplied === null ? null : $this->createList($supplied, $targetClass);
    }

    /**
     * The titles that a select field's source gives its options, by ID, which the field's form shows instead of the
     * record's own title. A source that a model or the field supplies as records has none.
     *
     * @return array<int, string>
     */
    private function readLabels(DataObject $record, FormField $field, string $relation): array
    {
        $isRecordSource = ($record->hasMethod('getRelationCandidates') && $record->getRelationCandidates($relation) !== null)
            || $field->hasMethod('getOptionSource')
            || ($field->hasMethod('getSourceList') && $field->getSourceList());
        if ($isRecordSource || !$field instanceof SelectField) {
            return [];
        }
        $labels = [];
        foreach ($field->getSource() as $key => $label) {
            if (is_int($key) && $key > 0 && is_string($label)) {
                $labels[$key] = $label;
            }
        }
        return $labels;
    }

    /**
     * The records a field offers: its own option source, the list of a searchable field, or the IDs of a select's options.
     *
     * @param int[]|null $ids
     * @return SS_List|int[]|null
     */
    private function readFieldSource(FormField $field, ?array $ids): SS_List|array|null
    {
        if ($field->hasMethod('getOptionSource')) {
            return $field->getOptionSource($ids);
        }
        if ($field->hasMethod('getSourceList') && $field->getSourceList()) {
            return $field->getSourceList();
        }
        if ($field instanceof SelectField) {
            $source = $field->getSource();
            // A grouped source or the empty string option has no ID keys
            return is_array($source) ? array_values(array_filter(array_keys($source), fn ($key) => is_int($key) && $key > 0)) : [];
        }
        return null;
    }

    /**
     * @param SS_List|int[] $source
     */
    private function createList(SS_List|array $source, string $targetClass): DataList
    {
        if (is_array($source) || !$source instanceof DataList) {
            // An empty IN () is invalid SQL, and no record has the ID 0
            $ids = is_array($source) ? $source : array_map('intval', $source->column('ID'));
            return DataObject::get($targetClass)->filter('ID', $ids ?: [0]);
        }
        if (!is_a($source->dataClass(), $targetClass, true)) {
            return $source->filter('ClassName', array_values(ClassInfo::subclassesFor($targetClass)));
        }
        return $source;
    }

    /**
     * @param array<string, string> $context
     * @return array{DataObject, FormField|null, string, string} The context record, the field of its form, the
     *     relation and its target class
     * @throws ApiException
     */
    private function resolveContextField(
        array $context,
        ServedClass $target,
        Member $member,
        bool $isLive,
        RequestHandler $requestHandler
    ): array {
        $apiContext = $this->resolveContextRecord($context, $member, $isLive);
        $record = $apiContext->getRecord();
        Probe::addToSummary('class', $record::class);
        $found = RelationResolver::singleton()->findTarget($record, $context['relation']);
        if (!$found || !$target->isServedClassName($found[2])) {
            throw $this->createNotAllowed();
        }
        [$relation, $kind, $targetClass] = $found;
        $form = ServedFormFactory::singleton()->createForm($apiContext, $requestHandler);
        return [$record, $this->findNamedField($form, $relation, $kind), $relation, $targetClass];
    }

    /**
     * The field of the form for a relation, unless it is read-only or disabled.
     */
    private function findRelationField(Form $form, string $relation, string $kind): ?FormField
    {
        $field = $this->findNamedField($form, $relation, $kind);
        return $field && $this->isWritable($field) ? $field : null;
    }

    private function isWritable(FormField $field): bool
    {
        return !$field->isReadonly() && !$field->isDisabled();
    }

    /**
     * The field of the form for a relation, as Foo or FooID for a has_one.
     */
    private function findNamedField(Form $form, string $relation, string $kind): ?FormField
    {
        $names = $kind === 'has_one' ? [$relation, $relation . 'ID'] : [$relation];
        foreach ($form->Fields()->dataFields() as $field) {
            if (in_array(preg_replace('/\[\]$/', '', $field->getName()), $names, true)) {
                // A field with no schema form still has its own source
                return $field instanceof UnsupportedField ? ($field->getOriginalField() ?? $field) : $field;
            }
        }
        return null;
    }

    /**
     * @return int[]|null The IDs a value sends, null when it holds anything that is not an ID
     */
    private function readIDs(mixed $value): ?array
    {
        $values = is_array($value) ? $value : [$value];
        $ids = [];
        foreach ($values as $item) {
            if ($item === null || $item === 0) {
                continue;
            }
            if (is_string($item) && preg_match('/^[1-9][0-9]*$/', $item)) {
                $item = (int) $item;
            }
            if (!is_int($item) || $item < 1) {
                return null;
            }
            $ids[] = $item;
        }
        return array_values(array_unique($ids));
    }

    /**
     * @return int[]
     */
    private function readHeldIDs(DataObject $record, string $relation, string $kind): array
    {
        if (!$record->isInDB()) {
            return [];
        }
        if ($kind === 'has_one') {
            return [(int) $record->{$relation . 'ID'}];
        }
        return array_map('intval', $record->$relation()->column('ID'));
    }

    /**
     * @return array<string, string> The context, with a record and a relation
     * @throws ApiException 400 when the context is malformed
     */
    private function readContext(mixed $context): array
    {
        $isValid = is_array($context) && array_filter($context, 'is_string') === $context
            && ($context['record'] ?? '') !== '' && ($context['relation'] ?? '') !== ''
            && (!isset($context['parent']) || preg_match('/^[0-9]+$/', $context['parent']));
        if (!$isValid) {
            throw $this->createMalformed();
        }
        return $context;
    }

    /**
     * The context record, saved or new, with the form variant the context names.
     *
     * @param array<string, string> $context
     * @throws ApiException
     */
    private function resolveContextRecord(array $context, Member $member, bool $isLive): ApiContext
    {
        $segments = explode('/', $context['record']);
        if (count($segments) < 2 || count($segments) > 3) {
            throw $this->createMalformed();
        }
        $entry = ResourceRegistry::singleton()->findByAddress($segments[0], $segments[1]);
        if (!$entry || $entry->isContextOnly()) {
            throw $this->createNotFound();
        }
        if (!isset($segments[2]) && !$entry->isSingleton()) {
            throw $this->createMalformed();
        }
        $resolver = RecordResolver::singleton();
        $variant = $resolver->parseVariant($context['variant'] ?? null, $entry);
        if (($segments[2] ?? '') === 'new') {
            $record = $this->createNewRecord($entry, $member, $context);
            return ApiContext::create($member, $entry, $record, $isLive, $variant);
        }
        $apiContext = ApiContext::create($member, $entry, $resolver->findRecord($entry, $member, $segments[2] ?? ''), $isLive, $variant);
        if (!$apiContext->canEdit()) {
            throw new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN_EDIT', 'You cannot edit this record.'));
        }
        return $apiContext;
    }

    /**
     * @param array<string, string> $context
     * @throws ApiException 403 when canCreate() refuses, 404 for a parent that is not viewable, 422 for a bad class
     */
    private function createNewRecord(ServedClass $entry, Member $member, array $context): DataObject
    {
        if ($entry->isSingleton() || !$entry->hasPermission($member)) {
            throw $entry->isSingleton() ? $this->createNotFound() : $this->createForbidden();
        }
        $resolver = RecordResolver::singleton();
        $record = $resolver->createNewRecord($entry, $context['class'] ?? null);
        $parentID = $context['parent'] ?? '0';
        $parent = (int) $parentID === 0 ? null : $resolver->findRecord($entry, $member, $parentID);
        if (!$record->canCreate($member, $parent ? ['Parent' => $parent] : [])) {
            throw $this->createForbidden();
        }
        return $record;
    }

    private function createMalformed(): ApiException
    {
        return new ApiException(
            400,
            'invalid_filter',
            _t(__CLASS__ . '.INVALID_CONTEXT', 'The context must name a record and a relation of it.')
        );
    }

    private function createNotFound(): ApiException
    {
        return new ApiException(404, 'not_found', _t(__CLASS__ . '.NOT_FOUND', 'The resource does not exist.'));
    }

    private function createForbidden(): ApiException
    {
        return new ApiException(403, 'forbidden', _t(__CLASS__ . '.FORBIDDEN', 'This field has no candidates you may choose from.'));
    }

    private function createNotAllowed(?string $key = null): ApiException
    {
        return new ApiException(
            422,
            'value_not_allowed',
            _t(__CLASS__ . '.VALUE_NOT_ALLOWED', 'The value is not one of the candidates of this field.'),
            $key
        );
    }
}
