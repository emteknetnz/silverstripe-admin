import { Fragment, useEffect, useMemo, useRef, type ReactNode, type RefObject } from 'react';
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import type { ApiRoot, LightItem } from '../../../contract/types';
import { _t, inject } from '../../../lib/i18n';

/** One item of a table point: `name` lets an extension find it, `content` is what renders */
export type ListCellItem = { name: string; content: ReactNode };

export type Column = ApiRoot['modules'][string]['resources'][string]['columns'][number];

/** The selection column: a checkbox per row and one in the header for the page shown */
export type ListSelection = {
  isChecked: (item: LightItem) => boolean;
  areAllChecked: boolean;
  /** The accessible name of a row's checkbox */
  label: (item: LightItem) => string;
  onToggle: (item: LightItem) => void;
  onToggleAll: () => void;
};

export type ListTableProps = {
  title: string;
  columns: Column[];
  items: LightItem[];
  offset: number;
  /** A column name, with a leading `-` for descending; empty when unsorted */
  sort: string;
  total: number;
  pageSize: number;
  onPage: (offset: number) => void;
  onSort: (sort: string) => void;
  /** The content of one cell, in place of its text; the first column's link is made here */
  renderCell?: (item: LightItem, column: Column, index: number) => ReactNode;
  /** The content of the actions cell of one row */
  renderActions: (item: LightItem, index: number) => ReactNode;
  /** Shows the selection column when given */
  selection?: ListSelection;
  /** The items of `updateListRowStart` for a row; a leading cell shows when any row has one */
  rowStart?: (item: LightItem) => ListCellItem[];
  /** The items of `updateListAfterRows`, each a row after the body rows */
  afterRows?: ListCellItem[];
  /** The caption is focusable, so a caller can move focus to it */
  captionRef?: RefObject<HTMLElement | null>;
};

export const toCellText = (value: unknown): string =>
  typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean'
    ? String(value)
    : '';

const toAriaSort = (direction: false | 'asc' | 'desc') => {
  if (direction === false) {
    return 'none';
  }
  return direction === 'asc' ? 'ascending' : 'descending';
};

export const ListTable = ({
  title,
  columns,
  items,
  offset,
  sort,
  total,
  pageSize,
  onPage,
  onSort,
  renderCell,
  renderActions,
  selection,
  rowStart,
  afterRows = [],
  captionRef,
}: ListTableProps) => {
  const pagingFocus = useRef<'previous' | 'next' | null>(null);
  const previousRef = useRef<HTMLButtonElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  const sorting = useMemo<SortingState>(
    () => (sort === '' ? [] : [{ id: sort.replace(/^-/, ''), desc: sort.startsWith('-') }]),
    [sort],
  );

  // A clicked paging button that becomes disabled drops focus to the page body: hand it to the other one
  useEffect(() => {
    if (pagingFocus.current !== null) {
      (pagingFocus.current === 'next' ? nextRef : previousRef).current?.focus();
      pagingFocus.current = null;
    }
  });

  const columnDefs = useMemo<ColumnDef<LightItem>[]>(
    () =>
      columns.map((column) => ({
        id: column.name,
        header: column.title,
        accessorFn: (item) => toCellText(item[column.name]),
        enableSorting: column.sortable,
      })),
    [columns],
  );

  // eslint-disable-next-line react-hooks/incompatible-library -- the table is not passed to memoised children
  const table = useReactTable({
    data: items,
    columns: columnDefs,
    getCoreRowModel: getCoreRowModel(),
    getRowId: (item) => String(item.ID),
    manualSorting: true,
    manualPagination: true,
    enableMultiSort: false,
    state: { sorting },
  });

  // There is no unsorted step: a click on the sorted column flips its direction
  const sortBy = (id: string, isDescending: boolean | undefined) => {
    onSort(`${isDescending === false ? '-' : ''}${id}`);
  };

  const rows = table.getRowModel().rows;
  const startCells = rows.map((row) => (rowStart ? rowStart(row.original) : []));
  const hasStart = startCells.some((cells) => cells.length > 0);
  const columnCount = columns.length + 1 + (selection ? 1 : 0) + (hasStart ? 1 : 0);
  return (
    <>
      <table className="list-grid__table">
        <caption ref={captionRef} className="list-grid__caption" tabIndex={-1}>
          {title}
        </caption>
        <thead>
          {table.getHeaderGroups().map((headerGroup) => (
            <tr key={headerGroup.id}>
              {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- the leading header is empty by spec */}
              {hasStart && <th scope="col" />}
              {selection && (
                <th scope="col">
                  <input
                    type="checkbox"
                    aria-label={_t('ListGrid.SELECT_ALL', 'Select all on this page')}
                    checked={selection.areAllChecked}
                    onChange={selection.onToggleAll}
                  />
                </th>
              )}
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
              <td colSpan={columnCount}>{_t('ListGrid.NO_ITEMS', 'No items')}</td>
            </tr>
          ) : (
            rows.map((row, index) => (
              <tr key={row.id}>
                {hasStart && (
                  <td>
                    {startCells[index].map((cell) => (
                      <Fragment key={cell.name}>{cell.content}</Fragment>
                    ))}
                  </td>
                )}
                {selection && (
                  <td>
                    <input
                      type="checkbox"
                      aria-label={selection.label(row.original)}
                      checked={selection.isChecked(row.original)}
                      onChange={() => selection.onToggle(row.original)}
                    />
                  </td>
                )}
                {/* Not flexRender, which mounts a cell function as a component: a new one would replace the cell */}
                {columns.map((column, columnIndex) => (
                  <td key={column.name}>
                    {renderCell
                      ? renderCell(row.original, column, columnIndex)
                      : toCellText(row.original[column.name])}
                  </td>
                ))}
                <td>{renderActions(row.original, index)}</td>
              </tr>
            ))
          )}
          {afterRows.map((item) => (
            <tr key={item.name}>
              <td colSpan={columnCount}>{item.content}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="list-screen__paging">
        <button
          ref={previousRef}
          type="button"
          className="btn btn-secondary"
          disabled={offset === 0}
          onClick={() => {
            if (offset - pageSize <= 0) {
              pagingFocus.current = 'next';
            }
            onPage(Math.max(0, offset - pageSize));
          }}
        >
          {_t('SilverStripe\\Forms\\GridField\\GridFieldPaginator.Previous', 'Previous')}
        </button>
        <button
          ref={nextRef}
          type="button"
          className="btn btn-secondary"
          disabled={offset + pageSize >= total}
          onClick={() => {
            if (offset + 2 * pageSize >= total) {
              pagingFocus.current = 'previous';
            }
            onPage(offset + pageSize);
          }}
        >
          {_t('SilverStripe\\Forms\\GridField\\GridFieldPaginator.Next', 'Next')}
        </button>
        {rows.length > 0 && (
          <p className="list-screen__total">
            {inject(_t('ListGrid.SHOWING', 'Showing {from} to {to} of {total}'), {
              from: String(offset + 1),
              to: String(offset + rows.length),
              total: String(total),
            })}
          </p>
        )}
      </div>
    </>
  );
};
