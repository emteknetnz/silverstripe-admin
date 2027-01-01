/* eslint-disable react/jsx-no-literals -- test text, not a user-facing string */
import { cleanup, render, screen, within } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { PagedList } from '../../../../contract/types';
import { ListTable, type ListSelection } from '../ListTable';
import { bodyRows } from './listToolbarHarness';

afterEach(() => {
  cleanup();
});

type Props = ComponentProps<typeof ListTable>;

const ITEMS = readFixture<PagedList>('paged-list.pages-list').items.slice(0, 2);
const ADDRESS = String(ITEMS[0].URLSegment);

const selection: ListSelection = {
  isChecked: vi.fn(() => false),
  areAllChecked: false,
  label: (item) => String(item.meta.title),
  onToggle: vi.fn(),
  onToggleAll: vi.fn(),
};

const rowStart = () => [{ name: 'x', content: 'X' }];

const afterRows = [{ name: 'one', content: 'After one' }];

/** A table with no `renderActions` */
const table = (next: Partial<Props> = {}) => {
  const props: Props = {
    title: 'Pages',
    columns: [
      { name: 'Title', title: 'Title', sortable: true },
      { name: 'URLSegment', title: 'Address', sortable: false },
    ],
    items: ITEMS,
    offset: 0,
    sort: '',
    total: ITEMS.length,
    pageSize: 20,
    onPage: vi.fn(),
    onSort: vi.fn(),
    ...next,
  };
  return <ListTable {...props} />;
};

const readHeaders = () => screen.getAllByRole('columnheader').map((cell) => cell.textContent);

const cellsOf = (row: HTMLElement) => within(row).getAllByRole('cell');

const readSpan = (name: string) => screen.getByRole('cell', { name }).getAttribute('colspan');

test('a table with no renderActions has no actions column', () => {
  render(table());
  expect(readHeaders()).toEqual(['Title', 'Address']);
  const rows = bodyRows();
  expect(rows.map((row) => cellsOf(row).length)).toEqual([2, 2]);
  expect(cellsOf(rows[0]).map((cell) => cell.textContent)).toEqual(['About us', ADDRESS]);
  expect(screen.getByRole('button', { name: 'Previous' })).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Next' })).toBeTruthy();
  expect(screen.getByText('Showing 1 to 2 of 2')).toBeTruthy();
});

test.each<{ name: string; extra: Partial<Props>; count: number }>([
  { name: 'a selection', extra: { selection }, count: 3 },
  { name: 'a leading cell', extra: { rowStart }, count: 3 },
  { name: 'a selection and a leading cell', extra: { selection, rowStart }, count: 4 },
])('a plain table with $name has $count columns', ({ extra, count }) => {
  render(table(extra));
  expect(screen.getAllByRole('columnheader')).toHaveLength(count);
  expect(bodyRows().map((row) => cellsOf(row).length)).toEqual([count, count]);
});

test('a plain table puts the leading cell before the selection cell and the columns', () => {
  render(table({ selection, rowStart }));
  const cells = cellsOf(bodyRows()[0]);
  expect(cells).toHaveLength(4);
  expect(cells[0].textContent).toBe('X');
  expect(within(cells[1]).getByRole('checkbox', { name: 'About us' })).toBeTruthy();
  expect(cells[2].textContent).toBe('About us');
  expect(cells[3].textContent).toBe(ADDRESS);
});

test.each<{ name: string; extra: Partial<Props>; span: string }>([
  { name: 'no selection', extra: {}, span: '2' },
  { name: 'a selection', extra: { selection }, span: '3' },
])('the empty row and the rows after it span a plain table with $name', ({ extra, span }) => {
  render(table({ items: [], total: 0, afterRows, ...extra }));
  expect(readSpan('No items')).toBe(span);
  expect(readSpan('After one')).toBe(span);
});

test('the rows after the body rows come last and span a plain table', () => {
  render(table({ afterRows }));
  expect(screen.queryByText('No items')).toBeNull();
  const rows = bodyRows();
  expect(rows[rows.length - 1].textContent).toBe('After one');
  expect(readSpan('After one')).toBe('2');
});

test('the actions column comes and goes with renderActions', () => {
  const renderActions = () => <button type="button">Go</button>;
  const view = render(table({ afterRows }));
  view.rerender(table({ afterRows, renderActions }));
  expect(readHeaders()).toEqual(['Title', 'Address', '']);
  for (const row of bodyRows().slice(0, ITEMS.length)) {
    expect(within(cellsOf(row)[2]).getByRole('button', { name: 'Go' })).toBeTruthy();
  }
  expect(readSpan('After one')).toBe('3');
  view.rerender(table({ afterRows }));
  expect(readHeaders()).toEqual(['Title', 'Address']);
  expect(screen.queryByRole('button', { name: 'Go' })).toBeNull();
  expect(readSpan('After one')).toBe('2');
});
