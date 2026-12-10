import React, { useEffect, useId, useRef, useState } from 'react';
import PropTypes from 'prop-types';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import Config from 'lib/Config';
import { callApi } from '../api';
import ErrorList from '../ErrorList';
import RelationDialog from './RelationDialog';
import FormEditScreen from '../FormEditScreen';
import RowActions from './RowActions';
import LinkExisting from './LinkExisting';

const PAGE_SIZE = 20;

const ARIA_SORT = { asc: 'ascending', desc: 'descending' };

const toErrors = (error) => (
  error.errors && error.errors.length ? error.errors : [{ code: 'error', value: error.message }]
);

const getRowLabel = (item, relation) => {
  const value = item[relation.columns[0].name];
  return value === null || value === undefined || String(value) === '' ? `Item ${item.ID}` : String(value);
};

const RelationGrid = ({ data }) => {
  const { relation } = data;
  const queryClient = useQueryClient();
  const searchId = `relation-grid-search-${relation.name}`;
  const typeId = useId();
  const [sort, setSort] = useState(null);
  const [offset, setOffset] = useState(0);
  const [term, setTerm] = useState('');
  const [q, setQ] = useState('');
  const [selected, setSelected] = useState([]);
  const [writeErrors, setWriteErrors] = useState([]);
  const [dialog, setDialog] = useState(null);
  const [typeName, setTypeName] = useState('');
  const [movedFocus, setMovedFocus] = useState(null);
  const [status, setStatus] = useState('');
  const moveButtons = useRef({});
  const captionRef = useRef(null);

  const canAdd = relation.canCreate && !relation.readOnly;
  const typesQuery = useQuery({
    queryKey: ['types', relation.list],
    queryFn: () => callApi('GET', `${relation.list}/types`),
    enabled: Boolean(canAdd),
  });

  const params = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(offset) });
  if (sort) {
    params.set('sort', sort.direction === 'desc' ? `-${sort.name}` : sort.name);
  }
  if (q) {
    params.set('q', q);
  }
  const listQuery = useQuery({
    queryKey: ['list', relation.list, params.toString()],
    queryFn: () => callApi('GET', `${relation.list}?${params.toString()}`),
  });

  const sortBy = (name) => {
    const direction = sort && sort.name === name && sort.direction === 'asc' ? 'desc' : 'asc';
    setSort({ name, direction });
    setOffset(0);
  };

  const submitSearch = (event) => {
    event.preventDefault();
    setQ(term);
    setOffset(0);
  };

  const result = listQuery.data;
  const items = (result && result.items) || [];
  const types = (typesQuery.data && typesQuery.data.items) || [];
  const chosenType = types.find((type) => type.className === typeName) || types[0];
  const removeVerb = { delete: 'Delete', unlink: 'Unlink' }[relation.remove];
  const hasSelection = !relation.readOnly && Boolean(removeVerb) && (relation.bulk || []).includes('remove');
  const canMove = !relation.readOnly && Boolean(relation.sort) && !sort && !q;
  const selectedItems = items.filter((item) => selected.includes(item.ID));
  const allSelected = items.length > 0 && selectedItems.length === items.length;

  const refreshList = () => queryClient.invalidateQueries({ queryKey: ['list', relation.list] });

  const write = async (request) => {
    setWriteErrors([]);
    try {
      await request();
    } catch (caught) {
      setWriteErrors(toErrors(caught));
      return false;
    }
    await refreshList();
    return true;
  };

  const announceRemoved = (message) => {
    setStatus(message);
    captionRef.current.focus();
  };

  const removeRow = async (item) => {
    const ok = await write(() => callApi('DELETE', `${relation.list}/${item.ID}`));
    if (ok) {
      announceRemoved(`${removeVerb === 'Unlink' ? 'Unlinked' : 'Deleted'} ${getRowLabel(item, relation)}`);
    }
    return ok;
  };

  const linkRow = (item) => write(() => callApi('PUT', `${relation.list}/${item.ID}`));

  const removeSelected = async () => {
    setWriteErrors([]);
    const results = await Promise.allSettled(
      selectedItems.map((item) => callApi('DELETE', `${relation.list}/${item.ID}`))
    );
    const failures = [];
    const removedIds = [];
    results.forEach((outcome, index) => {
      if (outcome.status === 'fulfilled') {
        removedIds.push(selectedItems[index].ID);
      } else {
        failures.push({ code: 'error', value: `${getRowLabel(selectedItems[index], relation)}: ${toErrors(outcome.reason)[0].value}` });
      }
    });
    setSelected((current) => current.filter((id) => !removedIds.includes(id)));
    setWriteErrors(failures);
    await refreshList();
    if (removedIds.length > 0) {
      announceRemoved(`${removeVerb === 'Unlink' ? 'Unlinked' : 'Deleted'} ${removedIds.length} items`);
    }
  };

  const toggleSelected = (id) => {
    setSelected((current) => (current.includes(id) ? current.filter((other) => other !== id) : [...current, id]));
  };

  const toggleAll = () => setSelected(allSelected ? [] : items.map((item) => item.ID));

  const moveRow = async (index, direction) => {
    const otherIndex = direction === 'up' ? index - 1 : index + 1;
    const position = (at) => offset + at + 1;
    const moved = items[index];
    const other = items[otherIndex];
    const ok = await write(() => callApi('PATCH', relation.list, {
      items: [{ ID: moved.ID, [relation.sort]: position(otherIndex) }, { ID: other.ID, [relation.sort]: position(index) }],
    }));
    if (ok) {
      setMovedFocus({ id: moved.ID, direction });
    }
  };

  useEffect(() => {
    if (!movedFocus) {
      return;
    }
    const preferred = moveButtons.current[`${movedFocus.id}-${movedFocus.direction}`];
    const fallback = moveButtons.current[`${movedFocus.id}-${movedFocus.direction === 'up' ? 'down' : 'up'}`];
    const target = preferred && !preferred.disabled ? preferred : fallback;
    if (target) {
      target.focus();
    }
    setMovedFocus(null);
  }, [movedFocus]);

  const openDialog = (event, details) => setDialog({ ...details, trigger: event.currentTarget });

  const closeDialog = () => {
    dialog.trigger.focus();
    setDialog(null);
  };

  const saveDialog = () => {
    closeDialog();
    refreshList();
  };

  const apiUrl = Config.get('apiUrl');
  const total = (result && result.total) || 0;
  const columnCount = relation.columns.length + 1 + (hasSelection ? 1 : 0);
  const error = listQuery.error;
  let errors = [];
  if (error) {
    errors = error.errors && error.errors.length ? error.errors : [{ code: 'error', value: error.message }];
  }
  const hasNext = offset + PAGE_SIZE < total;

  return (
    <div className="relation-grid">
      <form className="relation-grid__search" role="search" onSubmit={submitSearch}>
        <label htmlFor={searchId}>
          Search
          {' '}
          <input id={searchId} type="search" value={term} onChange={(event) => setTerm(event.target.value)} />
        </label>
        <button type="submit" className="btn btn-secondary">Search</button>
      </form>
      <ErrorList errors={errors} />
      {canAdd && chosenType && (
        <div className="relation-grid__add">
          {types.length > 1 && (
            <label htmlFor={typeId}>
              Type
              {' '}
              <select id={typeId} value={chosenType.className} onChange={(event) => setTypeName(event.target.value)}>
                {types.map((type) => <option key={type.className} value={type.className}>{type.title}</option>)}
              </select>
            </label>
          )}
          <button
            type="button"
            className="btn btn-primary"
            onClick={(event) => openDialog(event, { mode: 'new', type: chosenType })}
          >
            Add
          </button>
        </div>
      )}
      {!relation.readOnly && relation.canLink && (
        <LinkExisting relation={relation} linkedIds={items.map((item) => item.ID)} onLink={linkRow} />
      )}
      {hasSelection && (
        <div className="relation-grid__bulk">
          <button
            type="button"
            className="btn btn-secondary"
            disabled={selectedItems.length === 0}
            onClick={removeSelected}
          >
            {`${removeVerb} selected`}
          </button>
        </div>
      )}
      <ErrorList errors={writeErrors} />
      <div role="status">{status}</div>
      <table className="relation-grid__table">
        <caption ref={captionRef} tabIndex={-1}>{relation.title}</caption>
        <thead>
          <tr>
            {hasSelection && (
              <th scope="col">
                <input type="checkbox" aria-label="Select all on this page" checked={allSelected} onChange={toggleAll} />
              </th>
            )}
            {relation.columns.map((column) => {
              if (!column.sortable) {
                return <th key={column.name} scope="col">{column.title}</th>;
              }
              const active = sort && sort.name === column.name;
              return (
                <th key={column.name} scope="col" aria-sort={active ? ARIA_SORT[sort.direction] : 'none'}>
                  <button type="button" className="relation-grid__sort" onClick={() => sortBy(column.name)}>
                    {column.title}
                  </button>
                </th>
              );
            })}
            <th scope="col" />
          </tr>
        </thead>
        <tbody>
          {result && items.length === 0 && (
            <tr><td colSpan={columnCount}>No items</td></tr>
          )}
          {items.map((item, index) => (
            <tr key={item.ID}>
              {hasSelection && (
                <td>
                  <input
                    type="checkbox"
                    aria-label={getRowLabel(item, relation)}
                    checked={selected.includes(item.ID)}
                    onChange={() => toggleSelected(item.ID)}
                  />
                </td>
              )}
              {relation.columns.map((column) => (
                <td key={column.name}>{item[column.name] === null || item[column.name] === undefined ? '' : String(item[column.name])}</td>
              ))}
              <td>
                {!relation.readOnly && (
                  <RowActions
                    removeVerb={removeVerb}
                    onEdit={(event) => openDialog(event, { mode: 'edit', item })}
                    onRemove={() => removeRow(item)}
                    move={canMove ? {
                      isFirst: index === 0,
                      isLast: index === items.length - 1,
                      onMove: (direction) => moveRow(index, direction),
                      register: (direction, node) => {
                        moveButtons.current[`${item.ID}-${direction}`] = node;
                      },
                    } : null}
                  />
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="relation-grid__paging">
        {items.length > 0 && (
          <span>{`Showing ${offset + 1} to ${offset + items.length} of ${total}`}</span>
        )}
        <button
          type="button"
          className="btn btn-secondary"
          disabled={offset === 0}
          onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
        >
          Previous
        </button>
        <button
          type="button"
          className="btn btn-secondary"
          disabled={!hasNext}
          onClick={() => setOffset(offset + PAGE_SIZE)}
        >
          Next
        </button>
      </div>
      {dialog && dialog.mode === 'edit' && (
        <RelationDialog title={`Edit ${getRowLabel(dialog.item, relation)}`} onClose={closeDialog}>
          <FormEditScreen recordUrl={`${apiUrl}/${relation.resource}/${dialog.item.ID}`} onSaved={saveDialog} />
        </RelationDialog>
      )}
      {dialog && dialog.mode === 'new' && (
        <RelationDialog title={`Add ${dialog.type.title}`} onClose={closeDialog}>
          <FormEditScreen
            schemaUrl={`${apiUrl}/${relation.resource}/new/schema?${new URLSearchParams({ 'context[class]': dialog.type.className })}`}
            createUrl={relation.list}
            className={dialog.type.className}
            onSaved={saveDialog}
          />
        </RelationDialog>
      )}
    </div>
  );
};

RelationGrid.propTypes = {
  data: PropTypes.shape({
    relation: PropTypes.shape({
      name: PropTypes.string.isRequired,
      title: PropTypes.string.isRequired,
      list: PropTypes.string.isRequired,
      columns: PropTypes.arrayOf(PropTypes.shape({
        name: PropTypes.string.isRequired,
        title: PropTypes.string.isRequired,
        sortable: PropTypes.bool,
      })).isRequired,
      resource: PropTypes.string,
      sort: PropTypes.string,
      canCreate: PropTypes.bool,
      canLink: PropTypes.bool,
      remove: PropTypes.string,
      readOnly: PropTypes.bool,
      bulk: PropTypes.arrayOf(PropTypes.string),
    }).isRequired,
  }).isRequired,
};

export default RelationGrid;
