/* eslint-disable react/jsx-no-literals -- test text, not a user-facing string */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { ComponentProps, ReactNode } from 'react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { LightItem, PagedList } from '../../../../contract/types';
import { API_URL, RECORDS, ROOT, addressOf, flush } from '../../../../esm/tests/shellHarness';
import { configureApi } from '../../../../lib/api/api';
import { answer, answerKey, seedExtension, stubApi } from '../../tests/recordHarness';
import { ListGrid } from '../ListGrid';
import type { Column } from '../ListTable';
import { before, bodyRows } from './listToolbarHarness';

const LIST = readFixture<PagedList>('paged-list.fields-records');
const LIST_URL = addressOf(RECORDS);
const ENTRY = ROOT.modules.admin.resources[RECORDS];
const ROUTE = '/fields-test/records';

type Props = ComponentProps<typeof ListGrid>;
type Action = { name: string };

const BASE: Props = {
  title: 'Records',
  listUrl: LIST_URL,
  columns: ENTRY.columns,
  editPath: ROUTE,
  resource: 'admin/fields-records',
  list: { ...ENTRY, extensions: [] },
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(URL, 'createObjectURL');
  Reflect.deleteProperty(URL, 'revokeObjectURL');
  document.querySelectorAll('.list-print').forEach((element) => element.remove());
});

const SearchProbe = () => <p>{['router search', useLocation().search].join(' ')}</p>;

type MountOptions = {
  route?: string;
  list?: PagedList;
  /** Answers beside the list read, keyed by `answerKey` */
  answers?: Parameters<typeof stubApi>[0];
};

/** Renders the grid; `rerender` renders the same mounted tree with other props */
const mount = async (
  props: Partial<Props> = {},
  { route = ROUTE, list = LIST, answers = {} }: MountOptions = {},
) => {
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
  const api = stubApi({ [answerKey('GET', LIST_URL)]: answer(list), ...answers });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (next: Partial<Props>) => (
    <QueryClientProvider client={client}>
      <MemoryRouter
        initialEntries={[route]}
        future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      >
        <ListGrid {...BASE} {...next} />
        <SearchProbe />
      </MemoryRouter>
    </QueryClientProvider>
  );
  const view = render(tree(props));
  await waitFor(() => expect(bodyRows()).toHaveLength(2));
  const reads = () =>
    api.callsTo('GET', LIST_URL).map((call) => new URL(call.url, 'http://x').searchParams);
  return { api, client, reads, rerender: (next: Partial<Props>) => view.rerender(tree(next)) };
};

const button = (name: string) => screen.getByRole<HTMLButtonElement>('button', { name });
const rowBox = (name: string) => screen.getByRole<HTMLInputElement>('checkbox', { name });
const areRowsChecked = () => ['First record', 'Second record'].map((name) => rowBox(name).checked);
const coreAction = () => ({ name: 'core', label: 'Core bulk', onClick: vi.fn() });

test('a filter is sent with the list request and held last in the query key', async () => {
  const filter = { ParentID: '6', ClassName: 'Page' };
  const { client, reads } = await mount({ filter });
  const sent = { 'filter[ParentID]': '6', 'filter[ClassName]': 'Page' };
  expect(Object.fromEntries(reads()[0])).toEqual({ limit: '20', offset: '0', ...sent });
  const queries = client.getQueryCache().getAll();
  expect(queries).toHaveLength(1);
  expect(queries[0].queryKey.slice(0, 5)).toEqual(['list', LIST_URL, 0, '', '']);
  expect(queries[0].queryKey.at(-1)).toEqual(filter);
  await client.invalidateQueries({ queryKey: ['list', LIST_URL] });
  await waitFor(() => expect(reads()).toHaveLength(2));
  expect(Object.fromEntries(reads()[1])).toMatchObject(sent);
});

test('another filter on the mounted grid reads again and clears the selection', async () => {
  const bulkActions = [coreAction()];
  const { reads, rerender } = await mount({ filter: { ParentID: '6' }, bulkActions });
  await userEvent.click(rowBox('First record'));
  expect(button('Core bulk').disabled).toBe(false);
  rerender({ filter: { ParentID: '7' }, bulkActions });
  await waitFor(() => expect(reads().at(-1)!.get('filter[ParentID]')).toBe('7'));
  await flush();
  expect(reads().at(-1)!.get('filter[ParentID]')).toBe('7');
  expect(areRowsChecked()).toEqual([false, false]);
  expect(button('Core bulk').disabled).toBe(true);
  rerender({ filter: { ParentID: '6' }, bulkActions });
  await flush();
  expect(areRowsChecked()).toEqual([false, false]);
});

test('an equal filter in a new object reads nothing and keeps the selection', async () => {
  const bulkActions = [coreAction()];
  const { reads, rerender } = await mount({ filter: { ParentID: '6' }, bulkActions });
  await userEvent.click(rowBox('First record'));
  await flush();
  const count = reads().length;
  rerender({ filter: { ParentID: '6' }, bulkActions });
  await flush();
  expect(reads()).toHaveLength(count);
  expect(rowBox('First record').checked).toBe(true);
  expect(button('Core bulk').disabled).toBe(false);
});

test('a change of filter leaves the paging, the sort and the search of the route', async () => {
  const search = '?offset=20&sort=-Title&q=rec';
  const { reads, rerender } = await mount(
    { filter: { ParentID: '6' } },
    { route: `${ROUTE}${search}`, list: { ...LIST, total: 45, offset: 20 } },
  );
  rerender({ filter: { ParentID: '7' } });
  await waitFor(() => expect(reads().at(-1)!.get('filter[ParentID]')).toBe('7'));
  const sent = reads().at(-1)!;
  expect(sent.get('offset')).toBe('20');
  expect(sent.get('sort')).toBe('-Title');
  expect(sent.get('q')).toBe('rec');
  expect(screen.getByText(`router search ${search}`)).toBeTruthy();
});

test('the export sends the filter in its body', async () => {
  const createObjectURL = vi.fn(() => 'blob:export-1');
  Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  const exportUrl = `${LIST_URL}:export`;
  const { api } = await mount(
    { filter: { ParentID: '6' } },
    {
      route: `${ROUTE}?sort=-Title&q=First`,
      answers: {
        [answerKey('POST', exportUrl)]: () =>
          new Response('Title\r\n', { status: 200, headers: { 'Content-Type': 'text/csv' } }),
      },
    },
  );
  await userEvent.click(await screen.findByRole('button', { name: 'Export to CSV' }));
  await waitFor(() => expect(createObjectURL).toHaveBeenCalled());
  expect(api.callsTo('POST', exportUrl).map((call) => call.body)).toEqual([
    { sort: '-Title', q: 'First', filter: { ParentID: '6' } },
  ]);
});

test('the print reads with the filter and prints plain text', async () => {
  const print = vi.spyOn(window, 'print').mockImplementation(() => {});
  const { reads } = await mount({
    filter: { ParentID: '6' },
    renderCell: () => <span>Custom</span>,
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Print' }));
  await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
  const printReads = reads().filter((params) => params.get('limit') === '100');
  expect(printReads).toHaveLength(1);
  expect(printReads[0].get('offset')).toBe('0');
  expect(printReads[0].get('filter[ParentID]')).toBe('6');
  const cells = [...document.querySelectorAll('.list-print tbody tr')].map((row) =>
    [...row.querySelectorAll('td')].map((cell) => cell.textContent),
  );
  expect(cells).toEqual([
    ['First record', 'The first record'],
    ['Second record', ''],
  ]);
});

test('a core bulk action gets the checked rows, and its success reads the list again', async () => {
  const onClick = vi.fn(() => Promise.resolve());
  const { reads } = await mount({
    bulkActions: [{ name: 'core', label: 'Core bulk', onClick }],
  });
  expect(button('Core bulk').disabled).toBe(true);
  expect(screen.getByRole('checkbox', { name: 'Select all on this page' })).toBeTruthy();
  await userEvent.click(rowBox('Second record'));
  await userEvent.click(rowBox('First record'));
  const count = reads().length;
  await userEvent.click(button('Core bulk'));
  await flush();
  expect(onClick.mock.calls).toEqual([[LIST.items]]);
  expect(reads()).toHaveLength(count + 1);
  expect(areRowsChecked()).toEqual([false, false]);
});

test('an extension receives the core bulk actions and can add to them', async () => {
  const url = '/_resources/app/client/dist/list-props-bulk.js';
  const seen: string[][] = [];
  await seedExtension(url, {
    updateBulkActions: (actions: Action[]) => {
      seen.push(actions.map((action) => action.name));
      return [...actions, { name: 'extra', label: 'Extra bulk', onClick: vi.fn() }];
    },
  });
  await mount({ bulkActions: [coreAction()], list: { ...ENTRY, extensions: [url] } });
  const extra = await screen.findByRole('button', { name: 'Extra bulk' });
  expect(seen.length).toBeGreaterThanOrEqual(1);
  seen.forEach((names) => expect(names).toEqual(['core']));
  expect(before(button('Core bulk'), extra)).toBe(true);
});

test.each([
  { scenario: 'not given', addPath: undefined, canCreate: true, href: `${ROUTE}/new` },
  { scenario: 'a path', addPath: '/pages/add/6', canCreate: true, href: '/pages/add/6' },
  { scenario: 'null', addPath: null, canCreate: true, href: null },
  { scenario: 'a path without create', addPath: '/pages/add/6', canCreate: false, href: null },
])('the add link when addPath is $scenario', async ({ addPath, canCreate, href }) => {
  await mount(addPath === undefined ? {} : { addPath }, {
    list: { ...LIST, can: { view: true, create: canCreate } },
  });
  await flush();
  const link = screen.queryByRole('link', { name: 'Add' });
  expect(link === null ? null : link.getAttribute('href')).toBe(href);
});

test.each([
  { value: false, isKept: true },
  { value: undefined, isKept: false },
  { value: null, isKept: false },
  { value: 0, isKept: false },
  { value: true, isKept: false },
])('a bulk action that resolves to $value keeps the selection: $isKept', async (row) => {
  const url = `/_resources/app/client/dist/list-props-settle-${String(row.value)}.js`;
  await seedExtension(url, {
    updateBulkActions: (actions: Action[]) => [
      ...actions,
      { name: 'settle', label: 'Settle', onClick: () => Promise.resolve(row.value) },
    ],
  });
  const { reads } = await mount({ list: { ...ENTRY, extensions: [url] } });
  await screen.findByRole('button', { name: 'Settle' });
  await userEvent.click(rowBox('First record'));
  await userEvent.click(rowBox('Second record'));
  await flush();
  const count = reads().length;
  await userEvent.click(button('Settle'));
  await flush();
  expect(reads()).toHaveLength(row.isKept ? count : count + 1);
  expect(areRowsChecked()).toEqual([row.isKept, row.isKept]);
  expect(button('Settle').disabled).toBe(!row.isKept);
});

test.each([
  { point: 'toolbar item', method: 'updateListToolbar' },
  { point: 'row action', method: 'updateListRowActions' },
])('a $point that resolves to false reads nothing', async ({ method }) => {
  const url = `/_resources/app/client/dist/list-props-${method}.js`;
  const onClick = vi.fn(() => Promise.resolve(false));
  await seedExtension(url, {
    [method]: (actions: Action[]) => [...actions, { name: 'noop', label: 'Do nothing', onClick }],
  });
  const [first, second] = LIST.items;
  const isRow = method === 'updateListRowActions';
  const { reads } = await mount(
    isRow ? {} : { list: { ...ENTRY, extensions: [url] } },
    isRow
      ? {
          list: {
            ...LIST,
            items: [{ ...first, meta: { ...first.meta, extensions: [url] } }, second],
          },
        }
      : {},
  );
  const noop = await screen.findByRole('button', { name: 'Do nothing' });
  await flush();
  const count = reads().length;
  await userEvent.click(noop);
  await flush();
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(reads()).toHaveLength(count);
});

test("a custom cell stands beside the grid's own cells", async () => {
  const renderCell = vi.fn((item: LightItem, column: Column): ReactNode => {
    if (column.name !== 'Description') {
      return undefined;
    }
    return item.ID === 1 ? <em>{`About ${item.ID}`}</em> : null;
  });
  await mount({ renderCell });
  const [first, second] = bodyRows().map((row) => within(row).getAllByRole('cell'));
  const linkIn = (cell: HTMLElement, name: string) =>
    within(cell).getByRole('link', { name }).getAttribute('href');
  expect(linkIn(first[0], 'First record')).toBe(`${ROUTE}/1`);
  expect(first[1].textContent).toBe('About 1');
  expect(linkIn(second[0], 'Second record')).toBe(`${ROUTE}/2`);
  expect(second[1].textContent).toBe('');
  expect(renderCell).toHaveBeenCalledWith(LIST.items[0], ENTRY.columns[0], 0);
  expect(renderCell).toHaveBeenCalledWith(LIST.items[0], ENTRY.columns[1], 1);
});

test('a custom cell stays in the page when the host renders again with a new function', async () => {
  const cellLabelled = (label: string) =>
    function renderLabelledCell(item: LightItem, column: Column) {
      return column.name === 'Description' ? (
        <button type="button">{`${label} ${item.ID}`}</button>
      ) : undefined;
    };
  const { rerender } = await mount({ renderCell: cellLabelled('Open') });
  const kept = button('Open 1');
  kept.focus();
  rerender({ renderCell: cellLabelled('Show') });
  expect(button('Show 1')).toBe(kept);
  expect(document.activeElement).toBe(kept);
  expect(screen.queryByRole('button', { name: 'Open 1' })).toBeNull();
});
