import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { LightItem, PagedList } from '../../../../contract/types';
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

const isFunctionOn = (value: unknown, key: string): boolean =>
  typeof value === 'object' && value !== null && typeof Reflect.get(value, key) === 'function';

beforeEach(resetShellDom);

afterEach(() => {
  vi.restoreAllMocks();
  restoreShell();
});

const RECORDS_PATH = addressOf(RECORDS);
const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;
const LIST = readFixture<PagedList>('paged-list.fields-records');
const [FIRST, SECOND] = LIST.items;

type Action = { name: string; label: string; onClick?: () => unknown };
type Extension = Record<string, unknown>;
type ListContext = { refresh: () => unknown; clearSelection: () => void };

const withExtensions = (item: LightItem, extensions: string[]): LightItem => ({
  ...item,
  meta: { ...item.meta, extensions },
});

const listWith = (first: string[]): PagedList => ({
  ...LIST,
  items: [withExtensions(FIRST, first), SECOND],
});

/** Puts a fake extension module in the cache of the module copies loaded after the module reset */
const seed = async (url: string, extension: Extension) => {
  const { loadModule } = await import('../../../../lib/modules/moduleLoader');
  return loadModule(url, () => Promise.resolve({ default: extension }));
};

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForBodyRows = (count = 2) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const CONTEXT_URL = '/_resources/app/client/dist/list-context-probe.js';

const bootList = async (extensions: string[], list: PagedList = LIST) => {
  const shell = installShell(RECORDS_ROUTE);
  const root = structuredClone(ROOT);
  root.modules.admin.resources[RECORDS] = {
    ...structuredClone(root.modules.admin.resources[RECORDS]),
    extensions,
  };
  shell.answerWith(API_URL, () => json(200, root));
  const gets: URL[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    if (url.pathname !== RECORDS_PATH) {
      return original!(input, init);
    }
    gets.push(url);
    return json(200, { ...list, offset: Number(url.searchParams.get('offset') ?? 0) });
  });
  const { bootShell } = await import('../../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { gets };
};

const bootExtension = async (extension: Extension) => {
  await seed(CONTEXT_URL, extension);
  return bootList([CONTEXT_URL]);
};

const checkRow = (name: string) => userEvent.click(screen.getByRole('checkbox', { name }));

const isChecked = (name: string) =>
  screen.getByRole<HTMLInputElement>('checkbox', { name }).checked;

const searchFor = async (text: string) => {
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), text);
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
};

const sortByTitle = () => {
  const header = screen.getAllByRole('columnheader').find((cell) => cell.textContent === 'Title')!;
  return userEvent.click(within(header).getByRole('button', { name: 'Title' }));
};

const lastOf = <T,>(items: T[]) => items[items.length - 1];

const makeDeferred = () => {
  let release: () => void = () => {};
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
};

type ContextCalls = Record<'bulk' | 'toolbar' | 'row', unknown[][]>;

/** One extension with the three list points, each recording the arguments after the actions */
const recordPoints = (calls: ContextCalls): Extension => ({
  updateBulkActions: (actions: Action[], ...rest: unknown[]) => {
    calls.bulk.push(rest);
    return [...actions, { name: 'probe', label: 'Probe bulk', onClick: vi.fn() }];
  },
  updateListToolbar: (items: Action[], ...rest: unknown[]) => {
    calls.toolbar.push(rest);
    return [...items, { name: 'tool', label: 'Probe tool', onClick: vi.fn() }];
  },
  updateListRowActions: (actions: Action[], ...rest: unknown[]) => {
    calls.row.push(rest);
    return [...actions, { name: 'rowprobe', label: 'Row probe', onClick: vi.fn() }];
  },
});

test('the three list points receive the list context with the path, the search, the sort and the selection', async () => {
  const calls: ContextCalls = { bulk: [], toolbar: [], row: [] };
  await seed(CONTEXT_URL, recordPoints(calls));
  await bootList([CONTEXT_URL], listWith([CONTEXT_URL]));
  await waitForBodyRows();
  await screen.findByRole('button', { name: 'Probe bulk' });
  await screen.findByRole('button', { name: 'Probe tool' });
  await screen.findByRole('button', { name: 'Row probe' });
  const initial = [lastOf(calls.bulk), lastOf(calls.toolbar), lastOf(calls.row)];
  initial.forEach(([, context]) => {
    expect(context).toMatchObject({
      list: RECORDS_PATH,
      selection: [],
    });
    expect(isFunctionOn(context, 'refresh')).toBe(true);
    expect(isFunctionOn(context, 'clearSelection')).toBe(true);
    expect(context).toHaveProperty('query', { q: '', sort: '' });
  });
  await searchFor('First');
  await sortByTitle();
  await checkRow('First record');
  await waitFor(() => expect(lastOf(calls.bulk)[1]).toHaveProperty('selection.length', 1));
  const root = ROOT.modules.admin.resources[RECORDS];
  [lastOf(calls.bulk), lastOf(calls.toolbar), lastOf(calls.row)].forEach(([, context]) => {
    expect(context).toMatchObject({ list: RECORDS_PATH });
    expect(context).toHaveProperty('query', { q: 'First', sort: 'Title' });
    expect(context).toHaveProperty('selection', [withExtensions(FIRST, [CONTEXT_URL])]);
  });
  expect(lastOf(calls.bulk)[0]).toEqual({ ...structuredClone(root), extensions: [CONTEXT_URL] });
  expect(lastOf(calls.toolbar)[0]).toEqual({ ...structuredClone(root), extensions: [CONTEXT_URL] });
  expect(lastOf(calls.row)[0]).toHaveProperty('ID', 1);
});

test('a bulk action that returns a promise refetches the list and clears the selection once it resolves', async () => {
  const deferred = makeDeferred();
  const { gets } = await bootExtension({
    updateBulkActions: (actions: Action[]) => [
      ...actions,
      { name: 'slow', label: 'Slow bulk', onClick: () => deferred.promise },
    ],
  });
  await waitForBodyRows();
  await checkRow('First record');
  await checkRow('Second record');
  await flush();
  const before = gets.length;
  await userEvent.click(screen.getByRole('button', { name: 'Slow bulk' }));
  await flush();
  expect(gets).toHaveLength(before);
  expect([isChecked('First record'), isChecked('Second record')]).toEqual([true, true]);
  act(() => {
    deferred.release();
  });
  await waitFor(() => expect(gets).toHaveLength(before + 1));
  await flush();
  expect(gets).toHaveLength(before + 1);
  expect(lastOf(gets).searchParams.get('offset')).toBe('0');
  expect(lastOf(gets).searchParams.has('q')).toBe(false);
  expect(lastOf(gets).searchParams.has('sort')).toBe(false);
  expect([isChecked('First record'), isChecked('Second record')]).toEqual([false, false]);
  expect(screen.getByRole('checkbox', { name: 'Select all on this page' })).toHaveProperty(
    'checked',
    false,
  );
  expect(screen.getByRole('button', { name: 'Slow bulk' }).hasAttribute('disabled')).toBe(true);
});

test('a toolbar item that returns a promise refetches the list with the search and keeps the selection', async () => {
  const { gets } = await bootExtension({
    updateBulkActions: (actions: Action[]) => [
      ...actions,
      { name: 'probe', label: 'Probe bulk', onClick: vi.fn() },
    ],
    updateListToolbar: (items: Action[]) => [
      ...items,
      { name: 'sync', label: 'Sync', onClick: () => Promise.resolve() },
    ],
  });
  await waitForBodyRows();
  await searchFor('First');
  await waitFor(() => expect(lastOf(gets).searchParams.get('q')).toBe('First'));
  await checkRow('First record');
  await flush();
  const before = gets.length;
  await userEvent.click(await screen.findByRole('button', { name: 'Sync' }));
  await waitFor(() => expect(gets).toHaveLength(before + 1));
  await flush();
  expect(gets).toHaveLength(before + 1);
  expect(lastOf(gets).searchParams.get('q')).toBe('First');
  expect(lastOf(gets).searchParams.get('offset')).toBe('0');
  expect(isChecked('First record')).toBe(true);
});

test('a toolbar item that returns nothing does not refetch the list', async () => {
  const plain = vi.fn();
  const { gets } = await bootExtension({
    updateBulkActions: (actions: Action[]) => [
      ...actions,
      { name: 'probe', label: 'Probe bulk', onClick: vi.fn() },
    ],
    updateListToolbar: (items: Action[]) => [
      ...items,
      { name: 'plain', label: 'Plain tool', onClick: plain },
    ],
  });
  await waitForBodyRows();
  await checkRow('First record');
  await flush();
  const before = gets.length;
  await userEvent.click(await screen.findByRole('button', { name: 'Plain tool' }));
  await flush();
  expect(plain).toHaveBeenCalledTimes(1);
  expect(gets).toHaveLength(before);
  expect(isChecked('First record')).toBe(true);
});

test('a row action that returns a promise refetches the list', async () => {
  await seed(CONTEXT_URL, {
    updateListRowActions: (actions: Action[]) => [
      ...actions,
      { name: 'mark', label: 'Mark', onClick: () => Promise.resolve() },
    ],
  });
  const { gets } = await bootList([], listWith([CONTEXT_URL]));
  await waitForBodyRows();
  const mark = await screen.findByRole('button', { name: 'Mark' });
  await flush();
  const before = gets.length;
  await userEvent.click(mark);
  await waitFor(() => expect(gets).toHaveLength(before + 1));
  await flush();
  expect(gets).toHaveLength(before + 1);
  expect(window.location.pathname).toBe(RECORDS_ROUTE);
});

test('an extension can call refresh and clearSelection of the context itself', async () => {
  const { gets } = await bootExtension({
    updateBulkActions: (actions: Action[]) => [
      ...actions,
      { name: 'probe', label: 'Probe bulk', onClick: vi.fn() },
    ],
    updateListToolbar: (items: Action[], _list: unknown, context: ListContext) => [
      ...items,
      {
        name: 'reset',
        label: 'Reset',
        onClick: () => {
          void context.refresh();
          context.clearSelection();
        },
      },
    ],
  });
  await waitForBodyRows();
  await checkRow('First record');
  await checkRow('Second record');
  await flush();
  const before = gets.length;
  await userEvent.click(await screen.findByRole('button', { name: 'Reset' }));
  await waitFor(() => expect(gets).toHaveLength(before + 1));
  expect([isChecked('First record'), isChecked('Second record')]).toEqual([false, false]);
});
