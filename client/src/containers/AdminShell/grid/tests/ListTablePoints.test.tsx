/* eslint-disable react/jsx-no-literals -- test text, not a user-facing string */
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../../tests/setup/console-guard';
import {
  API_URL,
  RECORDS,
  ROOT,
  flush,
  resetShellDom,
  restoreShell,
} from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { answer, answerKey, seedExtension, stubApi } from '../../tests/recordHarness';
import {
  FIRST,
  LIST,
  ROWS_LIST,
  ROWS_URL,
  STUB_URL,
  bodyRows,
  bootList,
  headerCells,
  renderGrid,
  waitForBodyRows,
  withRelation,
} from './tablePointHarness';

beforeEach(() => {
  resetShellDom();
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
});

afterEach(() => {
  cleanup();
  restoreShell();
});

type Item = { name: string; label?: string; content?: unknown; onClick?: () => unknown };

const probeBulk = (actions: Item[]) => [
  ...actions,
  { name: 'probe', label: 'Probe bulk', onClick: () => undefined },
];

const cellsOf = (row: HTMLElement) => within(row).getAllByRole('cell');

const lastRows = (count: number) => screen.getAllByRole('row').slice(-count);

test('the list grid applies the row start point: a leading cell in every row, before the selection cell', async () => {
  await bootList({
    updateBulkActions: probeBulk,
    updateListRowStart: (cells: Item[], row: { ID: number }) =>
      row.ID === FIRST.ID
        ? [
            ...cells,
            { name: 'a', content: <button type="button">Handle A</button> },
            { name: 'b', content: <button type="button">Handle B</button> },
          ]
        : cells,
  });
  await waitForBodyRows();
  await screen.findByRole('button', { name: 'Probe bulk' });
  const [firstRow, secondRow] = bodyRows();
  const [firstLead, firstNext] = cellsOf(firstRow);
  expect(
    within(firstLead)
      .getAllByRole('button')
      .map((button) => button.textContent),
  ).toEqual(['Handle A', 'Handle B']);
  expect(within(firstNext).getByRole('checkbox', { name: 'First record' })).toBeTruthy();
  const [secondLead, secondNext] = cellsOf(secondRow);
  expect(secondLead.textContent).toBe('');
  expect(within(secondLead).queryByRole('button')).toBeNull();
  expect(within(secondNext).getByRole('checkbox', { name: 'Second record' })).toBeTruthy();
  expect(headerCells()[0].textContent).toBe('');
  bodyRows().forEach((row) => expect(cellsOf(row)).toHaveLength(headerCells().length));
});

test('the list grid applies the after rows point: each item is a row after the body rows, spanning every column', async () => {
  await bootList({
    updateListAfterRows: (rows: Item[]) => [
      ...rows,
      { name: 'one', content: 'After one' },
      { name: 'two', content: 'After two' },
    ],
  });
  await waitForBodyRows(4);
  const [one, two] = lastRows(2);
  expect([one.textContent, two.textContent]).toEqual(['After one', 'After two']);
  [one, two].forEach((row) => {
    expect(cellsOf(row)).toHaveLength(1);
    expect(cellsOf(row)[0].getAttribute('colspan')).toBe(String(headerCells().length));
  });
  const [first, second] = bodyRows();
  expect(first.textContent).toContain('First record');
  expect(second.textContent).toContain('Second record');
  expect(bodyRows().slice(2)).toEqual([one, two]);
});

test('the list grid applies the after rows point after the No items row of an empty list', async () => {
  await bootList(
    {
      updateListAfterRows: (rows: Item[]) => [
        ...rows,
        { name: 'one', content: 'After one' },
        { name: 'two', content: 'After two' },
      ],
    },
    { list: { ...LIST, items: [], total: 0 } },
  );
  await screen.findByText('No items');
  await waitForBodyRows(3);
  expect(bodyRows().map((row) => row.textContent)).toEqual(['No items', 'After one', 'After two']);
  lastRows(2).forEach((row) => {
    expect(cellsOf(row)[0].getAttribute('colspan')).toBe(String(headerCells().length));
  });
});

test('a table point result of the wrong shape is skipped and logged, leaving the table as it was', async () => {
  // Each render applies each point again, and each application logs once
  const badStart = vi.fn(() => [{ name: 'bad' }]);
  const badAfter = vi.fn(() => [{ content: 'Bad after' }]);
  await bootList([
    {
      updateListRowStart: (cells: Item[]) => [...cells, { name: 'good', content: 'Good start' }],
      updateListAfterRows: (rows: Item[]) => [...rows, { name: 'good', content: 'Good after' }],
    },
    {
      updateListRowStart: badStart,
      updateListAfterRows: badAfter,
    },
  ]);
  await waitForBodyRows(3);
  expect(
    bodyRows()
      .slice(0, 2)
      .map((row) => cellsOf(row)[0].textContent),
  ).toEqual(['Good start', 'Good start']);
  expect(screen.getByText('Good after')).toBeTruthy();
  expect(screen.queryByText('Bad after')).toBeNull();
  badStart.mock.calls.forEach(() => expectConsole('error', 'updateListRowStart'));
  badAfter.mock.calls.forEach(() => expectConsole('error', 'updateListAfterRows'));
});

test('an extension that leaves the row start point empty for every row adds no column', async () => {
  await bootList({
    updateListRowStart: (cells: Item[]) => cells,
    updateListAfterRows: (rows: Item[]) => rows,
  });
  await waitForBodyRows();
  await flush();
  const columns = ROOT.modules.admin.resources[RECORDS].columns.length;
  expect(headerCells()).toHaveLength(columns + 1);
  expect(
    within(cellsOf(bodyRows()[0])[0]).getByRole('link', { name: 'First record' }),
  ).toBeTruthy();
  expect(screen.getAllByRole('row')).toHaveLength(3);
});

test('a read-only relation grid applies neither table point', async () => {
  await seedExtension(STUB_URL, {
    updateListRowStart: (cells: Item[]) => [
      ...cells,
      { name: 'drag', content: <button type="button">Drag</button> },
    ],
    updateListAfterRows: (rows: Item[]) => [...rows, { name: 'add', content: 'Inline row' }],
    updateListToolbar: (items: Item[]) => [
      ...items,
      { name: 'tool', label: 'Probe tool', onClick: () => undefined },
    ],
  });
  stubApi({ [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST) });
  const field = getFixtureField('Rows', 'form-schema.fields-record-relations-readonly').field;
  renderGrid(withRelation(field, { extensions: [STUB_URL] }));
  await waitFor(() => expect(bodyRows()).toHaveLength(ROWS_LIST.items.length));
  await screen.findByRole('button', { name: 'Probe tool' });
  expect(screen.queryByRole('button', { name: 'Drag' })).toBeNull();
  expect(screen.queryByText('Inline row')).toBeNull();
});
