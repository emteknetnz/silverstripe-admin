<?php

namespace SilverStripe\Admin\Api;

use SilverStripe\Control\HTTPRequest;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Model\List\SS_List;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\FieldType\DBString;
use SilverStripe\Security\Member;

/**
 * Answers a list request: paging, filter, sort and q, then canView() on each record.
 */
class RecordLister
{
    use Injectable;

    private const DEFAULT_LIMIT = 20;

    private const MAX_LIMIT = 100;

    private const BATCH_SIZE = 1000;

    private const SEARCH_FILTERS = [
        'ExactMatch',
        'PartialMatch',
        'StartsWith',
        'EndsWith',
        'GreaterThan',
        'LessThan',
        'GreaterThanOrEqual',
        'LessThanOrEqual',
    ];

    /**
     * @return array{items: array, total: int, limit: int, offset: int, can: array}
     */
    public function list(HTTPRequest $request, ServedClass $entry, Member $member, ?DataList $base = null, bool $keepBaseOrder = false): array
    {
        [$limit, $offset] = $this->readPaging($request);
        $at = $this->readAt($request);
        $className = $entry->getClassName();
        $list = $base ?? DataObject::get($className);
        if ($entry->getFilter()) {
            $list = $list->filter($entry->getFilter());
        }
        $list = $this->applyFilter($list, $request, $className);
        $list = $this->applySearch($list, $request, $className);
        $list = $this->applySort($list, $request, $entry, $keepBaseOrder);
        $visibleIDs = $this->findVisibleIDs($list, $entry, $member);
        if ($at !== null) {
            $position = array_flip($visibleIDs)[$at] ?? null;
            if ($position === null) {
                throw $this->createInvalidAt();
            }
            $offset = intdiv($position, $limit) * $limit;
        }
        $items = [];
        $pageIDs = array_slice($visibleIDs, $offset, $limit);
        if ($pageIDs) {
            $records = [];
            foreach ($list->byIDs($pageIDs) as $record) {
                $records[$record->ID] = $record;
            }
            $batch = RecordRepresenter::singleton()->createListBatch($entry, array_values($records));
            foreach (array_intersect($pageIDs, array_keys($records)) as $id) {
                $items[] = RecordRepresenter::singleton()->representListItem($entry, $records[$id], $batch);
            }
        }
        $total = count($visibleIDs);
        $can = ['view' => true, 'create' => $className::singleton()->canCreate($member)];
        return ['items' => $items, 'total' => $total, 'limit' => $limit, 'offset' => $offset, 'can' => $can];
    }

    /**
     * @return array{int, int} The limit and the offset
     */
    public function readPaging(HTTPRequest $request): array
    {
        $limit = $request->getVar('limit') ?? RecordLister::DEFAULT_LIMIT;
        $offset = $request->getVar('offset') ?? 0;
        $isValid = (is_string($limit) || is_int($limit)) && preg_match('/^[1-9][0-9]{0,8}$/', (string) $limit)
            && (is_string($offset) || is_int($offset)) && preg_match('/^[0-9]{1,9}$/', (string) $offset)
            && (int) $limit <= RecordLister::MAX_LIMIT;
        if (!$isValid) {
            throw new ApiException(400, 'invalid_paging', 'The limit must be 1 to 100 and the offset a whole number.');
        }
        return [(int) $limit, (int) $offset];
    }

    /**
     * The ID of the visible records of the list in list order. A page keeps reading batches, so every batch is read.
     *
     * @return array<int, int>
     */
    private function findVisibleIDs(SS_List $list, ServedClass $entry, Member $member): array
    {
        $singleton = $entry->getClassName()::singleton();
        $ids = [];
        for ($rawOffset = 0;; $rawOffset += RecordLister::BATCH_SIZE) {
            $batch = $list->limit(RecordLister::BATCH_SIZE, $rawOffset)->toArray();
            $served = array_filter($batch, fn (DataObject $record) => $entry->isServedClassName($record->ClassName));
            $viewable = $singleton->hasMethod('filterApiViewable')
                ? $singleton->filterApiViewable($served, $member)
                : array_filter($served, fn (DataObject $record) => $record->canView($member));
            foreach ($viewable as $record) {
                $ids[] = $record->ID;
            }
            if (count($batch) < RecordLister::BATCH_SIZE) {
                return $ids;
            }
        }
    }

    private function readAt(HTTPRequest $request): ?string
    {
        $at = $request->getVar('at');
        if ($at === null) {
            return null;
        }
        if ($request->getVar('offset') !== null || !is_string($at) || !preg_match('/^[1-9][0-9]{0,8}$/', $at)) {
            throw $this->createInvalidAt();
        }
        return $at;
    }

    private function createInvalidAt(): ApiException
    {
        return new ApiException(400, 'invalid_paging', 'The at must be the ID of a record in the list, and cannot be used with offset.');
    }

    /**
     * Reads filter[Field], filter[Field:SearchFilter] and filter[Field:SearchFilter:not].
     */
    public function applyFilter(SS_List $list, HTTPRequest $request, string $className): SS_List
    {
        $filters = $request->getVar('filter');
        if ($filters === null) {
            return $list;
        }
        if (!is_array($filters)) {
            throw $this->createInvalidFilter();
        }
        $fields = DataObject::getSchema()->databaseFields($className);
        foreach ($filters as $key => $value) {
            $parts = explode(':', (string) $key);
            $modifier = $parts[1] ?? 'ExactMatch';
            $isValid = isset($fields[$parts[0]])
                && !$this->isSecretField($className, $parts[0])
                && is_scalar($value)
                && in_array($modifier, RecordLister::SEARCH_FILTERS, true)
                && count($parts) <= 3
                && (!isset($parts[2]) || $parts[2] === 'not');
            if (!$isValid) {
                throw $this->createInvalidFilter();
            }
            $list = $list->filter(implode(':', $parts), $value);
        }
        return $list;
    }

    /**
     * q searches the string summary fields of the class.
     */
    public function applySearch(SS_List $list, HTTPRequest $request, string $className): SS_List
    {
        $q = $request->getVar('q');
        if ($q === null || $q === '') {
            return $list;
        }
        $singleton = DataObject::singleton($className);
        $searchFields = [];
        foreach (array_keys($singleton->summaryFields()) as $name) {
            if (DataObject::getSchema()->databaseField($className, $name) && $singleton->dbObject($name) instanceof DBString) {
                $searchFields[] = $name . ':PartialMatch';
            }
        }
        if (!is_string($q) || !$searchFields) {
            throw $this->createInvalidFilter();
        }
        return $list->filterAny(array_fill_keys($searchFields, $q));
    }

    private function applySort(DataList $list, HTTPRequest $request, ServedClass $entry, bool $keepBaseOrder): DataList
    {
        $sort = $request->getVar('sort');
        if ($sort === null && $keepBaseOrder) {
            return $list;
        }
        $fields = DataObject::getSchema()->databaseFields($entry->getClassName());
        $items = [$entry->getSortField()];
        if ($sort !== null) {
            $items = is_string($sort) ? explode(',', $sort) : [''];
        }
        $order = [];
        foreach ($items as $item) {
            $name = ltrim($item, '-');
            if (!isset($fields[$name]) || $this->isSecretField($entry->getClassName(), $name)) {
                throw new ApiException(400, 'invalid_sort', 'The sort must name database fields.');
            }
            $order[$name] = str_starts_with($item, '-') ? 'DESC' : 'ASC';
        }
        // A last sort on ID keeps pages stable
        $order['ID'] ??= 'ASC';
        return $list->sort($order);
    }

    /**
     * Password and the hidden_fields of the class (Member's salt and login hashes) are never filtered or sorted on.
     */
    private function isSecretField(string $className, string $name): bool
    {
        $hidden = (array) Config::inst()->get($className, 'hidden_fields');
        return $name === 'Password' || in_array($name, $hidden, true);
    }

    private function createInvalidFilter(): ApiException
    {
        return new ApiException(400, 'invalid_filter', 'The filter or search is not valid for this resource.');
    }
}
