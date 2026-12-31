<?php

declare(strict_types=1);

namespace SilverStripe\Admin\Api\Records;

use SilverStripe\Admin\Api\ApiException;
use SilverStripe\Admin\Api\ServedClass;
use SilverStripe\Admin\Dev\Sabotage;
use SilverStripe\Control\HTTPRequest;
use SilverStripe\Core\ClassInfo;
use SilverStripe\Core\Config\Config;
use SilverStripe\Core\Convert;
use SilverStripe\Core\Injector\Injectable;
use SilverStripe\Core\Injector\Injector;
use SilverStripe\ORM\DataList;
use SilverStripe\ORM\DataObject;
use SilverStripe\ORM\DataQuery;
use SilverStripe\ORM\FieldType\DBString;
use SilverStripe\Security\Member;
use SilverStripe\Versioned\Versioned;

/**
 * Answers a list request: filter, search and sort in the query, then canView() in batches, then one page of light items.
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
     * @param DataList|null $source The list to page, such as a relation, instead of every record of the entry. The
     * answer then has no can, because it describes the collection of the entry
     * @param array<string, string> $defaultOrder Column and direction used when the request has no sort
     * @param callable|null $decorate Called with each item and its record, returns the item
     * @return array{items: array, total: int, limit: int, offset: int, can?: array}
     * @throws ApiException 400 for a bad limit, offset, at, filter, sort or q
     */
    public function list(
        HTTPRequest $request,
        ServedClass $entry,
        Member $member,
        ?DataList $source = null,
        array $defaultOrder = [],
        ?callable $decorate = null
    ): array {
        [$limit, $offset] = $this->readPaging($request);
        $at = $this->readAt($request);
        $className = $entry->getClassName();
        $list = $source ?? DataObject::get($className);
        $list = $this->applyFilter($list, $request, $entry, $member);
        $list = $this->applySearch($list, $request, $entry);
        // A relation list and a children list keep their own order
        $list = $this->applySort($list, $request, $className, $defaultOrder, $source ? null : $entry->getFirstClass());
        $visibleIDs = $this->findVisibleIDs($list, $entry, $member);
        if ($at !== null) {
            $position = array_search($at, $visibleIDs, true);
            if ($position === false) {
                throw $this->createInvalidAt();
            }
            $offset = intdiv($position, $limit) * $limit;
        }
        $items = [];
        $pageIDs = array_slice($visibleIDs, $offset, $limit);
        if ($pageIDs) {
            $records = [];
            foreach ($list->byIDs($pageIDs) as $record) {
                $records[(int) $record->ID] = $record;
            }
            $representer = RecordRepresenter::singleton();
            $representer->prepareListPage($entry, array_values($records), $member);
            $isLive = Versioned::get_stage() === Versioned::LIVE;
            $parentIDs = $entry->isHierarchy() ? HierarchyResolver::singleton()->findParentIDsWithChildren($entry, $pageIDs) : [];
            foreach ($pageIDs as $id) {
                if (isset($records[$id])) {
                    // Jig sabotage switch, removed before the pull requests (see Sabotage)
                    if (Sabotage::isOn('form-per-row')) {
                        $records[$id]->getCMSFields();
                    }
                    $item = $representer->representListItem($entry, $records[$id], $member, $isLive);
                    if ($entry->isHierarchy()) {
                        $item['meta']['hasChildren'] = in_array($id, $parentIDs, true);
                    }
                    $items[] = $decorate ? $decorate($item, $records[$id]) : $item;
                }
            }
        }
        $body = [
            'items' => $items,
            'total' => count($visibleIDs),
            'limit' => $limit,
            'offset' => $offset,
        ];
        return $source === null ? $body + ['can' => ['view' => true, 'create' => $entry->canCreate($member)]] : $body;
    }

    /**
     * One page of picker candidates: the list of candidates with the filter, search and sort of a list read.
     * The candidates are not filtered with canView(), because the picker's own form decides what is on offer.
     *
     * @param array<int, string> $labels Titles by ID that the field's form shows, used instead of the record's title
     * @return array{items: array<array{ID: int, Title: string}>, total: int, limit: int, offset: int}
     * @throws ApiException 400 for a bad limit, offset, filter, sort or q
     */
    public function listCandidates(
        HTTPRequest $request,
        ServedClass $entry,
        DataList $candidates,
        Member $member,
        array $labels = []
    ): array {
        [$limit, $offset] = $this->readPaging($request);
        $className = $entry->getClassName();
        $served = array_values(array_filter(
            ClassInfo::subclassesFor($className),
            fn (string $name) => $entry->isServedClassName($name)
        ));
        $list = $candidates->filter('ClassName', $served);
        $list = $this->filterOwnerExists($list, $entry);
        $list = $this->applyFilter($list, $request, $entry, $member);
        $list = $this->applySearch($list, $request, $entry);
        $list = $this->applySort($list, $request, $className);
        $items = [];
        foreach ($list->limit($limit, $offset) as $record) {
            $items[] = ['ID' => (int) $record->ID, 'Title' => $labels[(int) $record->ID] ?? (string) $record->getTitle()];
        }
        return ['items' => $items, 'total' => $list->count(), 'limit' => $limit, 'offset' => $offset];
    }

    /**
     * A record whose owner relation names no record is not a candidate, as it is not in a list.
     */
    private function filterOwnerExists(DataList $list, ServedClass $entry): DataList
    {
        $relation = $entry->getOwnerRelation();
        if ($relation === '') {
            return $list;
        }
        $schema = DataObject::getSchema();
        $className = $entry->getClassName();
        $ownerClass = $schema->hasOneComponent($className, $relation);
        $ownerTable = $schema->tableName($schema->baseDataClass($ownerClass));
        $column = $relation . 'ID';
        $table = $schema->tableForField($className, $column);
        return $list->where("\"$table\".\"$column\" IN (SELECT \"ID\" FROM \"$ownerTable\")");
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
            throw new ApiException(
                400,
                'invalid_paging',
                _t(__CLASS__ . '.INVALID_PAGING', 'The limit must be 1 to 100 and the offset a whole number.')
            );
        }
        return [(int) $limit, (int) $offset];
    }

    private function readAt(HTTPRequest $request): ?int
    {
        $at = $request->getVar('at');
        if ($at === null) {
            return null;
        }
        if ($request->getVar('offset') !== null || !is_string($at) || !preg_match('/^[1-9][0-9]{0,8}$/', $at)) {
            throw $this->createInvalidAt();
        }
        return (int) $at;
    }

    private function createInvalidAt(): ApiException
    {
        return new ApiException(
            400,
            'invalid_paging',
            _t(__CLASS__ . '.INVALID_AT', 'The at must be the ID of a record in the list, and cannot be used with offset.')
        );
    }

    /**
     * The list of the request with its filter, search and sort applied, before any record is checked for view.
     *
     * @throws ApiException 400 for a bad filter, sort or q
     */
    public function createFilteredList(HTTPRequest $request, ServedClass $entry, Member $member): DataList
    {
        $className = $entry->getClassName();
        $list = $this->applyFilter(DataObject::get($className), $request, $entry, $member);
        $list = $this->applySearch($list, $request, $entry);
        return $this->applySort($list, $request, $className, [], $entry->getFirstClass());
    }

    /**
     * The IDs of the visible records of the list in list order. A page keeps reading batches, so every batch is read.
     *
     * @return int[]
     */
    public function findVisibleIDs(DataList $list, ServedClass $entry, Member $member): array
    {
        $singleton = $entry->getClassName()::singleton();
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        $hasHook = !Sabotage::isOn('list-skips-filter') && $singleton->hasMethod('filterApiViewable');
        $columns = (array) Config::inst()->get($entry->getClassName(), 'api_view_columns');
        // Jig sabotage switch, removed before the pull requests (see Sabotage)
        $showsHidden = Sabotage::isOn('list-shows-hidden-row');
        $ids = [];
        for ($rawOffset = 0;; $rawOffset += RecordLister::BATCH_SIZE) {
            $batchList = $list->limit(RecordLister::BATCH_SIZE, $rawOffset);
            if ($hasHook) {
                $rows = $this->readRows($batchList, $columns);
                $served = array_values(array_filter($rows, fn (array $row) => $entry->isServedClassName($row['ClassName'])));
                // The hook decides which rows are visible, the list keeps its own order
                $viewable = array_flip(array_map('intval', $singleton->filterApiViewable($served, $member)));
                foreach ($served as $row) {
                    if ($showsHidden || isset($viewable[(int) $row['ID']])) {
                        $ids[] = (int) $row['ID'];
                    }
                }
                $batchCount = count($rows);
            } else {
                $batch = $batchList->toArray();
                $served = array_filter($batch, fn (DataObject $record) => $entry->isServedClassName($record->ClassName));
                $viewable = array_filter($served, function (DataObject $record) use ($entry, $member, $showsHidden) {
                    $source = $entry->getPermissionSource($record);
                    return $source !== null && ($showsHidden || $source->canView($member));
                });
                foreach ($viewable as $record) {
                    $ids[] = (int) $record->ID;
                }
                $batchCount = count($batch);
            }
            if ($batchCount < RecordLister::BATCH_SIZE) {
                return $ids;
            }
        }
    }

    /**
     * The ID, ClassName and the given columns of each record of the list, read without building the records.
     *
     * @param string[] $columns
     * @return array<int, array<string, mixed>>
     */
    private function readRows(DataList $list, array $columns): array
    {
        $rows = [];
        $query = $list->setQueriedColumns(array_merge(['ID', 'ClassName'], $columns))->dataQuery()->execute();
        foreach ($query as $row) {
            $rows[] = array_intersect_key($row, array_flip(array_merge(['ID', 'ClassName'], $columns)));
        }
        return $rows;
    }

    /**
     * Reads filter[Field], filter[Field:SearchFilter], filter[Field:SearchFilter:not] and the filters of the entry.
     */
    private function applyFilter(DataList $list, HTTPRequest $request, ServedClass $entry, Member $member): DataList
    {
        $filters = $request->getVar('filter');
        if ($filters === null) {
            return $list;
        }
        if (!is_array($filters)) {
            throw $this->createInvalidFilter();
        }
        $className = $entry->getClassName();
        $fields = DataObject::getSchema()->databaseFields($className);
        $entryFilters = $entry->getFilters();
        foreach ($filters as $key => $value) {
            if (isset($entryFilters[$key]) && is_scalar($value)) {
                $list = Injector::inst()->get($entryFilters[$key])->apply($list, (string) $value, $member);
                continue;
            }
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
     * q searches the string database fields among the list keys.
     */
    private function applySearch(DataList $list, HTTPRequest $request, ServedClass $entry): DataList
    {
        $q = $request->getVar('q');
        if ($q === null || $q === '') {
            return $list;
        }
        $className = $entry->getClassName();
        $singleton = DataObject::singleton($className);
        $searchFields = [];
        foreach ($entry->getListFields() as $name) {
            if (DataObject::getSchema()->databaseField($className, $name)
                && !$this->isSecretField($className, $name)
                && $singleton->dbObject($name) instanceof DBString
            ) {
                $searchFields[] = $name . ':PartialMatch';
            }
        }
        if (!is_string($q) || !$searchFields) {
            throw $this->createInvalidFilter();
        }
        return $list->filterAny(array_fill_keys($searchFields, $q));
    }

    /**
     * @param array<string, string> $defaultOrder Column and direction used when the request has no sort
     */
    private function applySort(
        DataList $list,
        HTTPRequest $request,
        string $className,
        array $defaultOrder = [],
        ?string $firstClass = null
    ): DataList {
        $sort = $request->getVar('sort');
        $items = [];
        if ($sort !== null) {
            $items = is_string($sort) ? explode(',', $sort) : [''];
        }
        $order = $sort === null ? $defaultOrder : [];
        foreach ($items as $item) {
            $name = ltrim($item, '-');
            if (!$this->isSortable($className, $name)) {
                throw new ApiException(
                    400,
                    'invalid_sort',
                    _t(__CLASS__ . '.INVALID_SORT', 'The sort must name database fields.')
                );
            }
            $order[$name] = str_starts_with($item, '-') ? 'DESC' : 'ASC';
        }
        if ($firstClass !== null) {
            return $this->sortFirstClass($list, $firstClass, $order);
        }
        // A list with no sort and no order of its own keeps the order the query already has: the class's default_sort
        if (!$order) {
            // A last sort on ID keeps pages stable
            return $list->alterDataQuery(function (DataQuery $query, DataList $list) {
                $list->applyRelation('ID', $column, true);
                $query->sort($column, 'ASC', false);
            });
        }
        // A last sort on ID keeps pages stable
        $order['ID'] ??= 'ASC';
        return $list->sort($order);
    }

    /**
     * Puts the records of a class and its subclasses before the others, then applies the order.
     *
     * @param array<string, string> $order Column and direction, empty for the default_sort of the list's class
     */
    private function sortFirstClass(DataList $list, string $firstClass, array $order): DataList
    {
        $names = array_map(
            fn (string $name) => Convert::raw2sql($name, true),
            array_values(ClassInfo::subclassesFor($firstClass))
        );
        $table = DataObject::getSchema()->baseDataTable($list->dataClass());
        $rank = "CASE WHEN \"$table\".\"ClassName\" IN (" . implode(',', $names) . ') THEN 0 ELSE 1 END';
        return $list->alterDataQuery(function (DataQuery $query, DataList $list) use ($rank, $order) {
            // The first sort replaces the order of the query, so the default_sort is applied again after it
            $query->sort($rank, 'ASC');
            if (!$order) {
                $query->sort(Config::inst()->get($list->dataClass(), 'default_sort'), null, false);
                $list->applyRelation('ID', $column, true);
                $query->sort($column, 'ASC', false);
                return;
            }
            foreach ($order as $column => $direction) {
                $query->sort($column, $direction, false);
            }
        });
    }

    /**
     * Whether sort=<name> is accepted: a database field of the class that is not secret.
     */
    public function isSortable(string $className, string $name): bool
    {
        return isset(DataObject::getSchema()->databaseFields($className)[$name])
            && !$this->isSecretField($className, $name);
    }

    /**
     * Password and the hidden_fields of the class are never filtered, searched or sorted on.
     */
    private function isSecretField(string $className, string $name): bool
    {
        $hidden = (array) Config::inst()->get($className, 'hidden_fields');
        return $name === 'Password' || in_array($name, $hidden, true);
    }

    private function createInvalidFilter(): ApiException
    {
        return new ApiException(
            400,
            'invalid_filter',
            _t(__CLASS__ . '.INVALID_FILTER', 'The filter or search is not valid for this resource.')
        );
    }
}
