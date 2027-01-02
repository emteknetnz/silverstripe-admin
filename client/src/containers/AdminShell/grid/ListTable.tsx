import { Fragment, useMemo, type ReactNode, type RefObject } from 'react';
import {
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from '@tanstack/react-table';
import type { ApiRoot, LightItem } from '../../../contract/types';
import { _t } from '../../../lib/i18n';
import { ListPager } from './ListPager';

/** One item of a table point: `name` lets an extension find it, `content` is what renders */
export type ListCellItem = { name: string; content: ReactNode };

export type Column = ApiRoot['modules'][string]['resources'][string]['columns'][number];

/** The selection column: a checkbox per row and one in the header for the page shown */
export type ListSelection = {
  isChecked: (item: LightItem) => boolean;
  areAllChecked: boolean;
  /** The accessible name of a row's checkbox */
  label: (item: LightItem) => string;
  /** A row that answers false has an empty cell */
  hasCheckbox?: (item: LightItem) => boolean;
  isDisabled?: (item: LightItem) => boolean;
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
  /** The content of the actions cell of one row; no actions column without it */
  renderActions?: (item: LightItem, index: number) => ReactNode;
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
  const sorting = useMemo<SortingState>(
    () => (sort === '' ? [] : [{ id: sort.replace(/^-/, ''), desc: sort.startsWith('-') }]),
    [sort],
  );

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
  const columnCount =
    columns.length + (renderActions ? 1 : 0) + (selection ? 1 : 0) + (hasStart ? 1 : 0);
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
              {renderActions && <th scope="col" />}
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
                    {(selection.hasCheckbox?.(row.original) ?? true) && (
                      <input
                        type="checkbox"
                        aria-label={selection.label(row.original)}
                        checked={selection.isChecked(row.original)}
                        disabled={selection.isDisabled?.(row.original)}
                        onChange={() => selection.onToggle(row.original)}
                      />
                    )}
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
                {renderActions && <td>{renderActions(row.original, index)}</td>}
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
      <ListPager
        offset={offset}
        total={total}
        pageSize={pageSize}
        itemCount={rows.length}
        onPage={onPage}
      />
    </>
  );
};
