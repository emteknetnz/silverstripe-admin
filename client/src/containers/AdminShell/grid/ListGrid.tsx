import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import type { ApiRoot, LightItem, PagedList } from '../../../contract/types';
import { ApiError, callApi } from '../../../lib/api/api';
import { _t, inject } from '../../../lib/i18n';
import { ListGridRowActions, type RowAction } from './ListGridRowActions';
import recordEditorSupport from './record-editor-support.json';
import './ListGrid.css';

const PAGE_SIZE = 20;

const placeholders = Object.entries(recordEditorSupport)
  .filter(([, support]) => support === 'placeholder')
  .map(([className]) => className);

export type Column = ApiRoot['modules'][string]['resources'][string]['columns'][number];

export type ListGridProps = {
  title: string;
  listUrl: string;
  columns: Column[];
  /** The router path of the resource, which the edit pages sit under */
  editPath: string;
};

const toCellText = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : '';

const toAriaSort = (direction: false | 'asc' | 'desc') => {
  if (direction === false) {
    return 'none';
  }
  return direction === 'asc' ? 'ascending' : 'descending';
};

const toRowLabel = (item: LightItem, columns: Column[]): string => {
  const text = columns.length > 0 ? toCellText(item[columns[0].name]) : '';
  return text === '' ? inject(_t('ListGrid.ITEM', 'Item {id}'), { id: String(item.ID) }) : text;
};

const toErrorMessages = (error: Error): string[] =>
  error instanceof ApiError && error.errors.length > 0
    ? error.errors.map((item) => item.value ?? error.message)
    : [error.message];

export const ListGrid = ({ title, listUrl, columns, editPath }: ListGridProps) => {
  const [offset, setOffset] = useState(0);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [sorting, setSorting] = useState<SortingState>([]);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const [status, setStatus] = useState('');
  const [deleteErrors, setDeleteErrors] = useState<string[]>([]);
  const captionRef = useRef<HTMLTableCaptionElement>(null);
  const buttonRefs = useRef(new Map<string, HTMLButtonElement>());
  const pendingFocus = useRef<string | null>(null);
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const sortParam = sorting.length === 0 ? '' : `${sorting[0].desc ? '-' : ''}${sorting[0].id}`;

  const { data, error } = useQuery({
    queryKey: ['list', listUrl, offset, search, sortParam],
    queryFn: async ({ signal }) => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(offset),
      });
      if (sortParam !== '') {
        params.set('sort', sortParam);
      }
      if (search !== '') {
        params.set('q', search);
      }
      const body = await callApi<PagedList>('GET', `${listUrl}?${params.toString()}`, {
        signal,
      });
      if (body === null) {
        throw new Error(`The API sent no body for ${listUrl}`);
      }
      return body;
    },
    retry: false,
    placeholderData: (previous) => previous,
  });

  useEffect(() => {
    if (pendingFocus.current !== null) {
      buttonRefs.current.get(pendingFocus.current)?.focus();
      pendingFocus.current = null;
    }
  });

  const deletion = useMutation({
    mutationFn: ({ ID }: { ID: number; label: string }) => callApi('DELETE', `${listUrl}/${ID}`),
    onSuccess: async (_body, { label }) => {
      setConfirmingId(null);
      captionRef.current?.focus();
      setStatus(inject(_t('ListGrid.DELETED', 'Deleted {label}'), { label }));
      await queryClient.invalidateQueries({ queryKey: ['list', listUrl] });
    },
    onError: (failure) => setDeleteErrors(toErrorMessages(failure)),
  });

  const startDelete = (id: number) => {
    setDeleteErrors([]);
    setConfirmingId(id);
    pendingFocus.current = `${id}:cancel`;
  };

  const cancelDelete = (id: number) => {
    setDeleteErrors([]);
    setConfirmingId(null);
    pendingFocus.current = `${id}:delete`;
  };

  const registerButton = (key: string, element: HTMLButtonElement | null) => {
    if (element) {
      buttonRefs.current.set(key, element);
    } else {
      buttonRefs.current.delete(key);
    }
  };

  const toActions = (item: LightItem): RowAction[] => {
    if (confirmingId === item.ID) {
      return [
        {
          name: 'confirm',
          label: _t('ListGrid.CONFIRM_DELETE', 'Confirm delete'),
          onClick: () => {
            setDeleteErrors([]);
            deletion.mutate({ ID: item.ID, label: toRowLabel(item, columns) });
          },
        },
        {
          name: 'cancel',
          label: _t('ListGrid.CANCEL', 'Cancel'),
          onClick: () => cancelDelete(item.ID),
        },
      ];
    }
    const actions: RowAction[] = [];
    if (item.meta.can?.edit) {
      actions.push({
        name: 'edit',
        label: _t('ListGrid.EDIT', 'Edit'),
        onClick: () => void navigate(`${editPath}/${item.ID}`),
      });
    }
    if (item.meta.can?.delete) {
      actions.push({
        name: 'delete',
        label: _t('ListGrid.DELETE', 'Delete'),
        onClick: () => startDelete(item.ID),
      });
    }
    return actions;
  };

  const columnDefs = useMemo<ColumnDef<LightItem>[]>(
    () =>
      columns.map(({ name, title: columnTitle, sortable }, index) => ({
        id: name,
        header: columnTitle,
        accessorFn: (item) => toCellText(item[name]),
        enableSorting: sortable,
        cell: ({ row, getValue }) =>
          index === 0 ? (
            <Link to={`${editPath}/${row.original.ID}`}>{String(getValue())}</Link>
          ) : (
            String(getValue())
          ),
      })),
    [columns, editPath],
  );

  // eslint-disable-next-line react-hooks/incompatible-library -- the table is not passed to memoised children
  const table = useReactTable({
    data: data?.items ?? [],
    columns: columnDefs,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (item) => String(item.ID),
    manualSorting: true,
    manualPagination: true,
    enableMultiSort: false,
    state: { sorting },
  });

  const submitSearch = (event: FormEvent) => {
    event.preventDefault();
    setOffset(0);
    setSearch(text);
  };

  // There is no unsorted step: a click on the sorted column flips its direction
  const sortBy = (id: string, isDescending: boolean | undefined) => {
    setOffset(0);
    setSorting([{ id, desc: isDescending === false }]);
  };

  const statusElement = (
    <div role="status" className="list-grid__status">
      {status}
    </div>
  );
  if (error) {
    return (
      <>
        <div role="alert">
          {toErrorMessages(error).map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </div>
        {statusElement}
      </>
    );
  }
  if (!data) {
    return (
      <>
        <p>{_t('Admin.LOADING', 'Loading...')}</p>
        {statusElement}
      </>
    );
  }
  const rows = table.getRowModel().rows;
  return (
    <div className="list-grid">
      {statusElement}
      {deleteErrors.length > 0 && (
        <div role="alert">
          {deleteErrors.map((message, index) => (
            <p key={index}>{message}</p>
          ))}
        </div>
      )}
      <div className="list-screen__toolbar">
        <form className="list-screen__search" onSubmit={submitSearch}>
          <input
            type="search"
            aria-label={_t('Admin.SEARCH', 'Search')}
            value={text}
            onChange={(event) => setText(event.target.value)}
          />
          <button type="submit">{_t('Admin.SEARCH', 'Search')}</button>
        </form>
        {data.can?.create && (
          <Link className="list-screen__add" to={`${editPath}/new`}>
            {_t('Admin.LIST_ADD', 'Add')}
          </Link>
        )}
        {placeholders.map((className) => (
          <div key={className} className="unsupported-field">
            {inject(_t('ListGrid.UNSUPPORTED_COMPONENT', '{className} is not supported yet'), {
              className,
            })}
          </div>
        ))}
      </div>
      <table className="list-grid__table">
        <caption ref={captionRef} className="list-grid__caption" tabIndex={-1}>
          {title}
        </caption>
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {headerGroup.headers.map((header) => {
                const { column } = header;
                const label = String(column.columnDef.header);
                return column.getCanSort() ? (
                  <th key={header.id} scope="col" aria-sort={toAriaSort(column.getIsSorted())}>
                    <button
                      type="button"
                      className="list-grid__sort"
                      onClick={() =>
                        sortBy(
                          column.id,
                          column.getIsSorted() === false
                            ? undefined
                            : column.getIsSorted() === 'desc',
                        )
                      }
                    >
                      {label}
                    </button>
                  </th>
                ) : (
                  <th key={header.id} scope="col">
                    {label}
                  </th>
                );
              })}
              {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- the actions header is empty by spec */}
              <th scope="col" />
            </tr>
          ))}
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr>
              <td colSpan={columns.length + 1}>{_t('ListGrid.NO_ITEMS', 'No items')}</td>
            </tr>
          ) : (
            rows.map((row) => (
              <tr key={row.id}>
                {row.getVisibleCells().map((cell) => (
                  <td key={cell.id}>{flexRender(cell.column.columnDef.cell, cell.getContext())}</td>
                ))}
                <td>
                  <ListGridRowActions
                    item={row.original}
                    actions={toActions(row.original)}
                    isConfirming={confirmingId === row.original.ID}
                    registerButton={registerButton}
                  />
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>
      <div className="list-screen__paging">
        <button
          type="button"
          disabled={offset === 0}
          onClick={() => setOffset(Math.max(0, offset - PAGE_SIZE))}
        >
          {_t('Admin.LIST_PREVIOUS', 'Previous')}
        </button>
        <button
          type="button"
          disabled={offset + PAGE_SIZE >= data.total}
          onClick={() => setOffset(offset + PAGE_SIZE)}
        >
          {_t('Admin.LIST_NEXT', 'Next')}
        </button>
        {rows.length > 0 && (
          <p className="list-screen__total">
            {inject(_t('ListGrid.SHOWING', 'Showing {from} to {to} of {total}'), {
              from: String(offset + 1),
              to: String(offset + rows.length),
              total: String(data.total),
            })}
          </p>
        )}
      </div>
    </div>
  );
};
