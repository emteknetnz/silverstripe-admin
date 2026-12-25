import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../../tests/setup/console-guard';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { PagedList } from '../../../../contract/types';
import {
  API_URL,
  FIELDS,
  RECORDS,
  ROOT,
  addressOf,
  flush,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../../esm/tests/shellHarness';

beforeEach(resetShellDom);

afterEach(() => {
  vi.restoreAllMocks();
  restoreShell();
});

const RECORDS_PATH = addressOf(RECORDS);
const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;
const LIST = readFixture<PagedList>('paged-list.fields-records');
const TOUCH = readFixture<unknown>('batch-operation-result.fields-records-touch');

const EMPTY_URL = '/_resources/app/client/dist/list-bulk-empty.js';
const ROW_BULK_URL = '/_resources/app/client/dist/list-bulk-row.js';
const TOUCH_URL = '/_resources/app/client/dist/list-bulk-touch.js';
const PROBE_URL = '/_resources/app/client/dist/list-bulk-probe.js';
const THROWS_URL = '/_resources/app/client/dist/list-bulk-throws.js';
const TOOLBAR_URL = '/_resources/app/client/dist/list-bulk-toolbar.js';
const PENDING_URL = '/_resources/app/client/dist/list-bulk-pending.js';

type Extension = Record<string, unknown>;
type Action = { name: string; label: string; onClick: (rows?: unknown) => void };
type RecordedCall = { method: string; path: string; body: unknown };

/** The API root entry of the records list, with the list-level extensions under test */
const entryWith = (extensions: string[]) => {
  const entry = ROOT.modules.admin.resources[RECORDS];
  return { ...structuredClone(entry), extensions };
};

const rootWith = (extensions: string[]) => {
  const root = structuredClone(ROOT);
  root.modules.admin.resources[RECORDS] = entryWith(extensions);
  return root;
};

/** Puts a fake extension module in the cache of the module copies loaded after the module reset */
const seed = async (url: string, extension: Extension | Promise<Extension>) => {
  const { loadModule } = await import('../../../../lib/modules/moduleLoader');
  return loadModule(url, () => Promise.resolve(extension).then((value) => ({ default: value })));
};

const boot = async (extensions: string[], list: PagedList = LIST) => {
  const shell = installShell(RECORDS_ROUTE);
  shell.answerWith(API_URL, () => json(200, rootWith(extensions)));
  const calls: RecordedCall[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    const method = init?.method ?? 'GET';
    if (url.pathname === `${RECORDS_PATH}:touch`) {
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, path: url.pathname, body });
      return json(200, TOUCH);
    }
    if (url.pathname === RECORDS_PATH) {
      return json(200, { ...list, offset: Number(url.searchParams.get('offset') ?? 0) });
    }
    return original!(input, init);
  });
  const { bootShell } = await import('../../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { calls };
};

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForBodyRows = (count = 2) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const cellCounts = () => bodyRows().map((row) => within(row).getAllByRole('cell').length);

const SELECT_ALL = { name: 'Select all on this page' };

const probeAction = (onClick = vi.fn()): Action => ({
  name: 'probe',
  label: 'Probe bulk',
  onClick,
});

test.each([
  { scenario: 'the list has no extensions', urls: [] as string[], rowExtension: false },
  { scenario: 'the extension returns no action', urls: [EMPTY_URL], rowExtension: false },
  { scenario: 'only a row has an extension', urls: [] as string[], rowExtension: true },
])('there is no selection column when $scenario', async ({ urls, rowExtension }) => {
  const emptyCalls: unknown[] = [];
  const rowBulk = vi.fn((actions: Action[]) => [...actions, probeAction()]);
  await seed(EMPTY_URL, {
    updateBulkActions: (actions: Action[]) => {
      emptyCalls.push(actions);
      return [];
    },
  });
  await seed(ROW_BULK_URL, { updateBulkActions: rowBulk });
  const items = LIST.items.map((item, index) =>
    rowExtension && index === 0
      ? { ...item, meta: { ...item.meta, extensions: [ROW_BULK_URL] } }
      : item,
  );
  await boot(urls, { ...LIST, items });
  await waitForBodyRows();
  if (urls.length > 0) {
    await waitFor(() => expect(emptyCalls.length).toBeGreaterThanOrEqual(1));
  }
  await flush();
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  expect(screen.queryByRole('checkbox', SELECT_ALL)).toBeNull();
  expect(screen.getAllByRole('columnheader')).toHaveLength(3);
  expect(cellCounts()).toEqual([3, 3]);
  expect(screen.queryByRole('button', { name: 'Probe bulk' })).toBeNull();
  expect(rowBulk).toHaveBeenCalledTimes(0);
});

test('a bulk action of a list extension gets the checked rows and posts touch', async () => {
  const seen: { names: string[]; list: unknown }[] = [];
  const clicked = vi.fn<(rows: { ID: number }[]) => void>();
  let answered: unknown = null;
  let hasAnswered = false;
  await seed(TOUCH_URL, {
    updateBulkActions: (actions: Action[], list: unknown, context: { list: string }) => {
      seen.push({ names: actions.map((action) => action.name), list });
      return [
        ...actions,
        {
          name: 'touch',
          label: 'Touch',
          onClick: async (rows: { ID: number }[]) => {
            clicked(rows);
            const { callApi } = await import('../../../../lib/api/api');
            answered = await callApi('POST', `${context.list}:touch`, {
              body: { ids: rows.map((row) => row.ID) },
            });
            hasAnswered = true;
          },
        },
      ];
    },
  });
  const { calls } = await boot([TOUCH_URL]);
  await waitForBodyRows();
  const selectAll = await screen.findByRole('checkbox', SELECT_ALL);
  await userEvent.click(screen.getByRole('checkbox', { name: 'Second record' }));
  await userEvent.click(screen.getByRole('checkbox', { name: 'First record' }));
  const touch = screen.getByRole('button', { name: 'Touch' });
  await userEvent.click(touch);
  await waitFor(() => expect(hasAnswered).toBe(true));
  expect(seen.length).toBeGreaterThanOrEqual(1);
  seen.forEach((call) => {
    expect(call.names).toEqual([]);
    expect(call.list).toEqual(entryWith([TOUCH_URL]));
  });
  const headers = screen.getAllByRole('columnheader');
  expect(within(headers[0]).getByRole('checkbox', SELECT_ALL)).toBe(selectAll);
  expect(headers[0].textContent).toBe('');
  const rows = bodyRows();
  expect(within(rows[0]).getAllByRole('cell')[0].querySelector('input')).toBe(
    screen.getByRole('checkbox', { name: 'First record' }),
  );
  expect(within(rows[1]).getAllByRole('cell')[0].querySelector('input')).toBe(
    screen.getByRole('checkbox', { name: 'Second record' }),
  );
  expect(cellCounts()).toEqual([4, 4]);
  expect(clicked).toHaveBeenCalledTimes(1);
  expect(clicked.mock.calls[0]).toHaveLength(1);
  const rowsArgument: { ID: number }[] = clicked.mock.calls[0][0];
  expect(rowsArgument.map((row) => row.ID)).toEqual([1, 2]);
  expect(rowsArgument).toEqual([LIST.items[0], LIST.items[1]]);
  expect(calls).toHaveLength(1);
  expect(calls[0].method).toBe('POST');
  expect(calls[0].path).toBe(`${RECORDS_PATH}:touch`);
  expect(calls[0].body).toEqual({ ids: [1, 2] });
  expect(answered).toEqual(TOUCH);
  expect(touch.getAttribute('type')).toBe('button');
  expect(screen.getByRole('table').contains(touch)).toBe(false);
});

test('a bulk action is disabled while no row is checked, and select all checks the page', async () => {
  const onClick = vi.fn();
  await seed(PROBE_URL, {
    updateBulkActions: (actions: Action[]) => [...actions, probeAction(onClick)],
  });
  await boot([PROBE_URL]);
  await waitForBodyRows();
  const probe = await screen.findByRole('button', { name: 'Probe bulk' });
  const first = screen.getByRole<HTMLInputElement>('checkbox', { name: 'First record' });
  const second = screen.getByRole<HTMLInputElement>('checkbox', { name: 'Second record' });
  const selectAll = screen.getByRole('checkbox', SELECT_ALL);
  expect(probe.hasAttribute('disabled')).toBe(true);
  await userEvent.click(first);
  expect(probe.hasAttribute('disabled')).toBe(false);
  await userEvent.click(first);
  expect(probe.hasAttribute('disabled')).toBe(true);
  await userEvent.click(selectAll);
  expect([first.checked, second.checked]).toEqual([true, true]);
  expect(probe.hasAttribute('disabled')).toBe(false);
  await userEvent.click(selectAll);
  expect([first.checked, second.checked]).toEqual([false, false]);
  expect(probe.hasAttribute('disabled')).toBe(true);
  expect(onClick).toHaveBeenCalledTimes(0);
});

test('a throwing list extension keeps the core list', async () => {
  const bulk = vi.fn(() => {
    throw new Error('list extension boom');
  });
  const toolbar = vi.fn(() => {
    throw new Error('list extension boom');
  });
  await seed(THROWS_URL, { updateBulkActions: bulk, updateListToolbar: toolbar });
  await boot([THROWS_URL]);
  await waitForBodyRows();
  await waitFor(() => expect(bulk.mock.calls.length).toBeGreaterThanOrEqual(1));
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  bodyRows().forEach((row) => {
    const cell = within(row).getAllByRole('cell').at(-1)!;
    expect(
      within(cell)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(['Edit', 'Delete']);
  });
  expect(screen.getByRole('searchbox', { name: 'Search' })).toBeTruthy();
  expect(screen.getByRole('link', { name: 'Add' })).toBeTruthy();
  const toolbarButtons = screen
    .getAllByRole('button')
    .filter((button) => !screen.getByRole('table').contains(button))
    .filter((button) => button.textContent === 'Search');
  expect(toolbarButtons).toHaveLength(1);
  expect(screen.queryByRole('button', { name: 'Probe tool' })).toBeNull();
  expect(bodyRows()).toHaveLength(2);
  bulk.mock.calls.forEach(() => expectConsole('error', 'updateBulkActions threw'));
  toolbar.mock.calls.forEach(() => expectConsole('error', 'updateListToolbar threw'));
});

test('a list toolbar item renders after the search form and Add, and its click gets no argument', async () => {
  const seen: { names: string[]; list: unknown }[] = [];
  const onClick = vi.fn();
  await seed(TOOLBAR_URL, {
    updateListToolbar: (items: Action[], list: unknown) => {
      seen.push({ names: items.map((item) => item.name), list });
      return [...items, { name: 'probe', label: 'Probe tool', onClick }];
    },
  });
  await boot([TOOLBAR_URL]);
  await waitForBodyRows();
  const button = await screen.findByRole('button', { name: 'Probe tool' });
  await userEvent.click(button);
  expect(seen.length).toBeGreaterThanOrEqual(1);
  seen.forEach((call) => {
    expect(call.names).toEqual(['export', 'print']);
    expect(call.list).toEqual(entryWith([TOOLBAR_URL]));
  });
  expect(button.getAttribute('type')).toBe('button');
  const add = screen.getByRole('link', { name: 'Add' });
  const search = screen.getByRole('searchbox', { name: 'Search' });
  const print = screen.getByRole('button', { name: 'Print' });
  expect(print.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  expect(add.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  expect(search.compareDocumentPosition(button) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  expect(screen.getByRole('table').contains(button)).toBe(false);
  expect(onClick).toHaveBeenCalledTimes(1);
  expect(onClick.mock.calls[0]).toHaveLength(0);
  expect(window.location.pathname).toBe(RECORDS_ROUTE);
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
});

test('the toolbar items and bulk controls wait for the list extensions to load', async () => {
  let release: (extension: Extension) => void = () => {};
  const pending = new Promise<Extension>((resolve) => {
    release = resolve;
  });
  void seed(PENDING_URL, pending);
  await boot([PENDING_URL]);
  await waitForBodyRows();
  expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
  expect(screen.queryByRole('button', { name: 'Probe bulk' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Probe tool' })).toBeNull();
  expect(cellCounts()).toEqual([3, 3]);
  const [first, second] = bodyRows();
  expect(within(first).getByRole('link', { name: 'First record' })).toBeTruthy();
  expect(within(second).getByRole('link', { name: 'Second record' })).toBeTruthy();
  act(() => {
    release({
      updateBulkActions: (actions: Action[]) => [...actions, probeAction()],
      updateListToolbar: (items: Action[]) => [
        ...items,
        { name: 'tool', label: 'Probe tool', onClick: vi.fn() },
      ],
    });
  });
  expect(await screen.findByRole('checkbox', SELECT_ALL)).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'Probe bulk' })).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'Probe tool' })).toBeTruthy();
  expect(cellCounts()).toEqual([4, 4]);
});
