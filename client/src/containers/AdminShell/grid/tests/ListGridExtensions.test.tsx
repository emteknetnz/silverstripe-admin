import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { expectConsole } from '../../../../../../../../../tests/setup/console-guard';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { LightItem, PagedList } from '../../../../contract/types';
import {
  FIELDS,
  RECORDS,
  addressOf,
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
const [FIRST, SECOND] = LIST.items;

const PROBE_URL = '/_resources/app/client/dist/list-row-probe.js';
const THROWS_URL = '/_resources/app/client/dist/list-row-throws.js';
const DISABLED_URL = '/_resources/app/client/dist/list-row-disabled.js';
const WRONG_URL = '/_resources/app/client/dist/list-row-wrong-shape.js';
const NO_DELETE_URL = '/_resources/app/client/dist/list-row-no-delete.js';

type Action = { name: string; label: string; onClick?: () => void; disabled?: boolean };
type Extension = Record<string, unknown>;

const withExtensions = (item: LightItem, extensions: string[]): LightItem => ({
  ...item,
  meta: { ...item.meta, extensions },
});

const listWith = (first: string[]): PagedList => ({
  ...LIST,
  items: [withExtensions(FIRST, first), SECOND],
});

/** Puts a fake extension module in the cache of the module copies loaded after the module reset */
const seed = async (url: string, extension: Extension | Promise<Extension>) => {
  const { loadModule } = await import('../../../../lib/modules/moduleLoader');
  const loading = loadModule(url, () =>
    Promise.resolve(extension).then((value) => ({ default: value })),
  );
  return loading;
};

const makeProbe = (calls: unknown[] = [], click: () => void = () => {}): Extension => ({
  updateListRowActions: (actions: Action[], row: { ID: number; Title: string }) => {
    calls.push({ names: actions.map((action) => action.name), id: row.ID, title: row.Title });
    return [...actions, { name: 'probe', label: `Probe ${row.ID}`, onClick: click }];
  },
});

const boot = async (list: PagedList) => {
  const shell = installShell(RECORDS_ROUTE);
  const deletions: string[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    if (init?.method === 'DELETE' && url.pathname.startsWith(`${RECORDS_PATH}/`)) {
      deletions.push(url.pathname);
      return new Response(null, { status: 204 });
    }
    if (url.pathname !== RECORDS_PATH) {
      return original!(input, init);
    }
    return json(200, { ...list, offset: Number(url.searchParams.get('offset') ?? 0) });
  });
  const { bootShell } = await import('../../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { deletions };
};

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForBodyRows = (count = 2) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const actionsCell = (row: HTMLElement) => within(row).getAllByRole('cell').at(-1)!;

const buttonTexts = (row: HTMLElement) =>
  within(actionsCell(row))
    .queryAllByRole('button')
    .map((button) => button.textContent);

test('a row extension adds an action that renders as a button and fires its onClick', async () => {
  const calls: unknown[] = [];
  const probeClick = vi.fn();
  await seed(PROBE_URL, makeProbe(calls, probeClick));
  const { deletions } = await boot(listWith([PROBE_URL]));
  await waitForBodyRows();
  const probe = await screen.findByRole('button', { name: 'Probe 1' });
  const [first, second] = bodyRows();
  expect(buttonTexts(first)).toEqual(['Edit', 'Delete', 'Probe 1']);
  within(actionsCell(first))
    .getAllByRole('button')
    .forEach((button) => expect(button.getAttribute('type')).toBe('button'));
  expect(buttonTexts(second)).toEqual(['Edit', 'Delete']);
  expect(calls.length).toBeGreaterThanOrEqual(1);
  calls.forEach((call) =>
    expect(call).toEqual({ names: ['edit', 'delete'], id: 1, title: 'First record' }),
  );
  await userEvent.click(probe);
  expect(probeClick).toHaveBeenCalledTimes(1);
  expect(deletions).toEqual([]);
  expect(window.location.pathname).toBe(RECORDS_ROUTE);
});

test('a row extension sees the view action for a read-only row', async () => {
  const calls: unknown[] = [];
  await seed(PROBE_URL, makeProbe(calls));
  const readOnly = listWith([PROBE_URL]);
  const [first] = readOnly.items;
  first.meta = { ...first.meta, can: { ...first.meta.can, edit: false } };
  await boot(readOnly);
  await waitForBodyRows();
  await screen.findByRole('button', { name: 'Probe 1' });
  expect(buttonTexts(bodyRows()[0])).toEqual(['View', 'Delete', 'Probe 1']);
  expect(calls.length).toBeGreaterThanOrEqual(1);
  calls.forEach((call) =>
    expect(call).toEqual({ names: ['view', 'delete'], id: 1, title: 'First record' }),
  );
});

test.each([
  { scenario: 'meta.extensions is empty', strip: false },
  { scenario: 'meta.extensions is absent', strip: true },
])('a row whose $scenario shows the core actions unchanged', async ({ strip }) => {
  const items = LIST.items.map((item) => {
    if (!strip) {
      return item;
    }
    const meta = { ...item.meta };
    delete meta.extensions;
    return { ...item, meta };
  });
  await boot({ ...LIST, items });
  await waitForBodyRows();
  bodyRows().forEach((row) => {
    expect(buttonTexts(row)).toEqual(['Edit', 'Delete']);
    expect(within(actionsCell(row)).getAllByRole('button')).toHaveLength(2);
  });
});

test('an extension removes a core action by its name', async () => {
  await seed(NO_DELETE_URL, {
    updateListRowActions: (actions: Action[]) =>
      actions.filter((action) => action.name !== 'delete'),
  });
  await boot(listWith([NO_DELETE_URL]));
  await waitForBodyRows();
  await waitFor(() => expect(buttonTexts(bodyRows()[0])).toEqual(['Edit']));
  expect(buttonTexts(bodyRows()[1])).toEqual(['Edit', 'Delete']);
});

test('a throwing method leaves the core actions and the next extension still applies', async () => {
  const thrower = vi.fn(() => {
    throw new Error('row extension boom');
  });
  await seed(THROWS_URL, { updateListRowActions: thrower });
  await seed(PROBE_URL, makeProbe());
  await boot(listWith([THROWS_URL, PROBE_URL]));
  await waitForBodyRows();
  await screen.findByRole('button', { name: 'Probe 1' });
  expect(buttonTexts(bodyRows()[0])).toEqual(['Edit', 'Delete', 'Probe 1']);
  expect(buttonTexts(bodyRows()[1])).toEqual(['Edit', 'Delete']);
  expect(thrower.mock.calls.length).toBeGreaterThanOrEqual(1);
  thrower.mock.calls.forEach(() => expectConsole('error', 'updateListRowActions threw'));
});

test('a row actions cell is empty while its extensions load, then shows the extended list', async () => {
  let release: (extension: Extension) => void = () => {};
  const pending = new Promise<Extension>((resolve) => {
    release = resolve;
  });
  void seed(PROBE_URL, pending);
  await boot(listWith([PROBE_URL]));
  await waitForBodyRows();
  const [first, second] = bodyRows();
  expect(buttonTexts(first)).toEqual([]);
  expect(within(first).getByRole('link', { name: 'First record' })).toBeTruthy();
  expect(buttonTexts(second)).toEqual(['Edit', 'Delete']);
  act(() => {
    release(makeProbe());
  });
  await screen.findByRole('button', { name: 'Probe 1' });
  expect(buttonTexts(bodyRows()[0])).toEqual(['Edit', 'Delete', 'Probe 1']);
});

test('the in-row delete confirm is not extended and Cancel brings back the extended list', async () => {
  await seed(PROBE_URL, makeProbe());
  const { deletions } = await boot(listWith([PROBE_URL]));
  await screen.findByRole('button', { name: 'Probe 1' });
  const [row] = bodyRows();
  await userEvent.click(within(row).getByRole('button', { name: 'Delete' }));
  expect(buttonTexts(row)).toEqual(['Confirm delete', 'Cancel']);
  expect(document.activeElement).toBe(within(row).getByRole('button', { name: 'Cancel' }));
  expect(deletions).toEqual([]);
  await userEvent.click(within(row).getByRole('button', { name: 'Cancel' }));
  expect(buttonTexts(row)).toEqual(['Edit', 'Delete', 'Probe 1']);
  expect(document.activeElement).toBe(within(row).getByRole('button', { name: 'Delete' }));
});

test('an extension action with disabled true renders a disabled button that a click does not fire', async () => {
  const lockedClick = vi.fn();
  const openClick = vi.fn();
  await seed(DISABLED_URL, {
    updateListRowActions: (actions: Action[]) => [
      ...actions,
      { name: 'locked', label: 'Locked', onClick: lockedClick, disabled: true },
      { name: 'open', label: 'Open', onClick: openClick, disabled: false },
    ],
  });
  await boot(listWith([DISABLED_URL]));
  await waitForBodyRows();
  const locked = await screen.findByRole('button', { name: 'Locked' });
  const [first, second] = bodyRows();
  expect(buttonTexts(first)).toEqual(['Edit', 'Delete', 'Locked', 'Open']);
  expect(buttonTexts(second)).toEqual(['Edit', 'Delete']);
  expect(locked.hasAttribute('disabled')).toBe(true);
  const open = within(first).getByRole('button', { name: 'Open' });
  const enabled = ['Open', 'Edit', 'Delete'].map((name) =>
    within(first).getByRole('button', { name }).hasAttribute('disabled'),
  );
  expect(enabled).toEqual([false, false, false]);
  await userEvent.click(locked);
  await userEvent.click(open);
  expect(lockedClick).toHaveBeenCalledTimes(0);
  expect(openClick).toHaveBeenCalledTimes(1);
  expect(window.location.pathname).toBe(RECORDS_ROUTE);
});

test.each([
  { scenario: 'undefined', bad: (): unknown => undefined },
  {
    scenario: 'an object',
    bad: (): unknown => ({ name: 'bad', label: 'Bad', onClick: () => {} }),
  },
  {
    scenario: 'an item without onClick',
    bad: (actions: Action[]): unknown => [...actions, { name: 'bad', label: 'Bad' }],
  },
])(
  'a method returning $scenario leaves the core actions and the next extension still applies',
  async ({ bad }) => {
    const wrong = vi.fn((actions: Action[]) => bad(actions));
    await seed(WRONG_URL, { updateListRowActions: wrong });
    await seed(PROBE_URL, makeProbe());
    await boot(listWith([WRONG_URL, PROBE_URL]));
    await waitForBodyRows();
    await screen.findByRole('button', { name: 'Probe 1' });
    expect(buttonTexts(bodyRows()[0])).toEqual(['Edit', 'Delete', 'Probe 1']);
    expect(buttonTexts(bodyRows()[1])).toEqual(['Edit', 'Delete']);
    expect(screen.queryByRole('button', { name: 'Bad' })).toBeNull();
    expect(wrong.mock.calls.length).toBeGreaterThanOrEqual(1);
    wrong.mock.calls.forEach(() => expectConsole('error', 'updateListRowActions'));
  },
);
