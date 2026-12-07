<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\Control\RequestHandler;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Forms\Form;
use SilverStripe\Forms\FormField;
use SilverStripe\Forms\SelectField;
use SilverStripe\Model\List\SS_List;
use SilverStripe\ORM\DataObject;

/**
 * Reads picker candidates from the form of a context record, for a list request and for the check on save.
 */
class OptionsResolver
{
    use Injectable;

    /**
     * @return array{items: array, total: int, limit: int, offset: int}
     */
    public function listCandidates(HTTPRequest $request, ServedClass $target, RequestHandler $controller): array
    {
        $context = $request->getVar('context');
        if (!is_array($context) || !is_string($context['record'] ?? null) || !is_string($context['relation'] ?? null)
            || (isset($context['variant']) && !is_string($context['variant']))
        ) {
            throw new ApiException(400, 'invalid_context', 'The context needs a record and a relation.');
        }
        $parts = explode('/', $context['record']);
        $recordEntry = count($parts) === 2 ? ResourceRegistry::singleton()->findByAddress($parts[0], $parts[1]) : null;
        $isSingletonContext = $recordEntry && $recordEntry->isSingleton();
        if (count($parts) !== 3 && !$isSingletonContext) {
            throw new ApiException(400, 'invalid_context', 'The context record must be <module>/<resource>/<id>, or <module>/<resource> for a singleton.');
        }
        $recordContext = RecordResolver::singleton()->resolveRecord($request, $parts[0], $parts[1], $parts[2] ?? '', $context['variant'] ?? '');
        if (!$recordContext->canEdit()) {
            throw new ApiException(403, 'forbidden', 'You cannot edit the context record.');
        }
        $relation = $context['relation'];
        $relationTarget = $this->findRelationTarget($recordContext->getRecord()::class, $relation);
        if (!$relationTarget || !is_a($relationTarget, $target->getClassName(), true)) {
            throw new ApiException(422, 'invalid_relation', 'The relation does not point at this resource.');
        }
        $form = ServedFormFactory::singleton()->createForm($recordContext, $controller);
        $field = $this->findField($form, $relation);
        $className = $target->getClassName();
        $source = $field ? $this->findOptionSource($field, $className) : null;
        if (!$field || $field->isReadonly() || $field->isDisabled() || !$source) {
            throw new ApiException(403, 'forbidden', 'The form does not offer this relation.');
        }
        $lister = RecordLister::singleton();
        [$limit, $offset] = $lister->readPaging($request);
        $list = $lister->applyFilter($source, $request, $className);
        $list = $lister->applySearch($list, $request, $className);
        $items = [];
        foreach ($list->limit($limit, $offset) as $candidate) {
            $items[] = ['ID' => $candidate->ID, 'Title' => $candidate->Title];
        }
        return ['items' => $items, 'total' => $list->count(), 'limit' => $limit, 'offset' => $offset];
    }

    /**
     * Each submitted ID of a relation key must be among the candidates of the field or already held by the record.
     * Runs before the transaction opens.
     *
     * @throws ApiException 422 value_not_allowed
     */
    public function assertWithinCandidates(ApiContext $context, Form $form, array $data): void
    {
        $record = $context->getRecord();
        foreach (array_keys($data) as $key) {
            $relation = $this->findRelationName($record::class, (string) $key);
            if ($relation === null) {
                continue;
            }
            $ids = $this->readIDs($data[$key], (string) $key);
            if (!$ids) {
                continue;
            }
            $field = $form->Fields()->dataFieldByName(ApiFieldNames::singleton()->toFormName($form, (string) $key) ?? (string) $key);
            $targetClass = $this->findRelationTarget($record::class, $relation);
            $source = $field && $targetClass ? $this->findOptionSource($field, $targetClass) : null;
            if (!$source) {
                throw new ApiException(422, 'value_not_allowed', 'The field offers no candidates to check.', (string) $key);
            }
            $allowed = array_merge($source->filter('ID', $ids)->column('ID'), $this->readHeldIDs($record, $relation, (string) $key));
            foreach ($ids as $id) {
                if (!in_array($id, array_map('strval', $allowed), true)) {
                    throw new ApiException(422, 'value_not_allowed', 'The value is not one of the candidates.', (string) $key);
                }
            }
        }
    }

    /**
     * A tree field has an option source. A select field holds an ID => title map, which becomes a list of the target class.
     */
    private function findOptionSource(FormField $field, string $targetClass): ?SS_List
    {
        if ($field->hasMethod('getOptionSource')) {
            return $field->getOptionSource();
        }
        if ($field instanceof SelectField) {
            $ids = array_keys($field->getSource());
            // An empty IN () is invalid SQL, and IDs are positive
            return DataObject::get($targetClass)->filter('ID', $ids ?: [0]);
        }
        return null;
    }

    private function findField(Form $form, string $relation): ?FormField
    {
        return $form->Fields()->dataFieldByName($relation) ?? $form->Fields()->dataFieldByName($relation . 'ID');
    }

    private function findRelationTarget(string $className, string $relation): ?string
    {
        $schema = DataObject::getSchema();
        $name = $schema->hasOneComponent($className, $relation) ? $relation : preg_replace('/ID$/', '', $relation);
        $target = $schema->hasOneComponent($className, $name) ?: $schema->hasManyComponent($className, $name);
        $target = $target ?: ($schema->manyManyComponent($className, $name)['childClass'] ?? null);
        return is_string($target) ? $target : null;
    }

    /**
     * @return string|null The relation name when the key is a has_one key (Foo or FooID) or a many_many name
     */
    private function findRelationName(string $className, string $key): ?string
    {
        $schema = DataObject::getSchema();
        $name = preg_replace('/ID$/', '', $key);
        if ($schema->hasOneComponent($className, $name) && str_ends_with($key, 'ID')) {
            return $name;
        }
        return $schema->manyManyComponent($className, $key) ? $key : null;
    }

    /**
     * @return string[] The positive whole number IDs of a value, none for null, 0 or an empty list
     */
    private function readIDs(mixed $value, string $key): array
    {
        $ids = [];
        foreach (is_array($value) ? $value : [$value] as $id) {
            if ($id === null || $id === '' || $id === 0 || $id === '0') {
                continue;
            }
            if ((!is_int($id) && !is_string($id)) || !preg_match('/^[1-9][0-9]*$/', (string) $id)) {
                throw new ApiException(422, 'value_not_allowed', 'The value is not a record ID.', $key);
            }
            $ids[] = (string) $id;
        }
        return array_values(array_unique($ids));
    }

    /**
     * @return array<int|string>
     */
    private function readHeldIDs(DataObject $record, string $relation, string $key): array
    {
        if ($key !== $relation) {
            return [$record->getField($key)];
        }
        return $record->$relation()->column('ID');
    }
}
