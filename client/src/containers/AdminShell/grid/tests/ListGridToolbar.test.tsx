/* eslint-disable @typescript-eslint/unbound-method -- expect() reads the window.print mock */
import { readFileSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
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
  vi.unstubAllGlobals();
  Reflect.deleteProperty(URL, 'createObjectURL');
  Reflect.deleteProperty(URL, 'revokeObjectURL');
  document.querySelectorAll('.list-print').forEach((element) => element.remove());
  restoreShell();
});

const RECORDS_PATH = addressOf(RECORDS);
const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;
const LIST = readFixture<PagedList>('paged-list.fields-records');

const TOOLBAR_URL = '/_resources/app/client/dist/list-toolbar-core.js';
const PENDING_URL = '/_resources/app/client/dist/list-toolbar-pending.js';

const CSV = '\uFEFFTitle,Description\r\n"First record","The first record"\r\n';
const CSV_FILE = 'fields-records-2026-12-24-101500.csv';

type Extension = Record<string, unknown>;
type Item = { name: string };
type RecordedCall = {
  method: string;
  pathname: string;
  params: URLSearchParams;
  body: unknown;
  headers: Headers;
};
type Answer = (call: RecordedCall) => Response | undefined;

const rootWith = (extensions: string[]) => {
  const root = structuredClone(ROOT);
  root.modules.admin.resources[RECORDS] = {
    ...structuredClone(root.modules.admin.resources[RECORDS]),
    extensions,
  };
  return root;
};

/** Puts a fake extension module in the cache of the module copies loaded after the module reset */
const seed = async (url: string, extension: Extension | Promise<Extension>) => {
  const { loadModule } = await import('../../../../lib/modules/moduleLoader');
  return loadModule(url, () => Promise.resolve(extension).then((value) => ({ default: value })));
};

const boot = async (route = RECORDS_ROUTE, extensions: string[] = [], answer?: Answer) => {
  const shell = installShell(route);
  shell.answerWith(API_URL, () => json(200, rootWith(extensions)));
  const calls: RecordedCall[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    if (!url.pathname.startsWith(RECORDS_PATH)) {
      return original!(input, init);
    }
    const call: RecordedCall = {
      method: init?.method ?? 'GET',
      pathname: url.pathname,
      params: url.searchParams,
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      headers: new Headers(init?.headers),
    };
    calls.push(call);
    const custom = answer?.(call);
    if (custom) {
      return custom;
    }
    return json(200, { ...LIST, offset: Number(url.searchParams.get('offset') ?? 0) });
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

const csvAnswer = () =>
  new Response(CSV, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${CSV_FILE}"`,
    },
  });

const isExport = (call: RecordedCall) => call.pathname === `${RECORDS_PATH}:export`;
const isPrintRead = (call: RecordedCall) => call.params.get('limit') === '100';

/** jsdom has no object URLs and would navigate on an anchor click */
const installSave = () => {
  const clicked: { href: string | null; download: string | null; inDocument: boolean }[] = [];
  // eslint-disable-next-line @typescript-eslint/no-unused-vars -- the parameter types the mock's calls
  const createObjectURL = vi.fn((_blob: Blob) => 'blob:export-1');
  const revokeObjectURL = vi.fn();
  Object.assign(URL, { createObjectURL, revokeObjectURL });
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    clicked.push({
      href: this.getAttribute('href'),
      download: this.getAttribute('download'),
      inDocument: document.body.contains(this),
    });
  });
  return { clicked, createObjectURL, revokeObjectURL };
};

const readBlob = (blob: Blob) =>
  new Promise<string>((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => fail(new Error('The blob could not be read'));
    reader.readAsText(blob);
  });

const stripBom = (text: string) => text.replace(/^\uFEFF/, '');

const printContainer = () => document.querySelector<HTMLElement>('.list-print');

const cellTexts = (container: HTMLElement) =>
  [...container.querySelectorAll('tbody tr')].map((row) =>
    [...row.querySelectorAll('td')].map((cell) => cell.textContent),
  );

const before = (first: Element, second: Element) =>
  (first.compareDocumentPosition(second) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;

test('with no extension the toolbar holds Export to CSV then Print after the search form and Add', async () => {
  window.print = vi.fn();
  await boot();
  await waitForBodyRows();
  const search = screen.getByRole('searchbox', { name: 'Search' });
  const add = screen.getByRole('link', { name: 'Add' });
  const exportButton = await screen.findByRole('button', { name: 'Export to CSV' });
  const printButton = screen.getByRole('button', { name: 'Print' });
  const table = screen.getByRole('table');
  [exportButton, printButton].forEach((button) => {
    expect(button.getAttribute('type')).toBe('button');
    expect(table.contains(button)).toBe(false);
  });
  expect(before(search, add)).toBe(true);
  expect(before(add, exportButton)).toBe(true);
  expect(before(exportButton, printButton)).toBe(true);
  expect(printContainer()).toBeNull();
  expect(window.print).not.toHaveBeenCalled();
});

test('list extensions receive the core items export then print, and can remove one by name', async () => {
  const seen: string[][] = [];
  await seed(TOOLBAR_URL, {
    updateListToolbar: (items: Item[]) => {
      seen.push(items.map((item) => item.name));
      return items.filter((item) => item.name !== 'print');
    },
  });
  await boot(RECORDS_ROUTE, [TOOLBAR_URL]);
  await waitForBodyRows();
  expect(await screen.findByRole('button', { name: 'Export to CSV' })).toBeTruthy();
  expect(seen.length).toBeGreaterThanOrEqual(1);
  seen.forEach((names) => expect(names).toEqual(['export', 'print']));
  expect(screen.queryByRole('button', { name: 'Print' })).toBeNull();
});

test('Export and Print wait for the list extensions to load', async () => {
  let release: (extension: Extension) => void = () => {};
  const pending = new Promise<Extension>((resolve) => {
    release = resolve;
  });
  void seed(PENDING_URL, pending);
  await boot(RECORDS_ROUTE, [PENDING_URL]);
  await waitForBodyRows();
  expect(screen.queryByRole('button', { name: 'Export to CSV' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Print' })).toBeNull();
  act(() => {
    release({ updateListToolbar: (items: Item[]) => items });
  });
  expect(await screen.findByRole('button', { name: 'Export to CSV' })).toBeTruthy();
  expect(await screen.findByRole('button', { name: 'Print' })).toBeTruthy();
});

test.each([
  {
    scenario: 'the current sort and search',
    route: `${RECORDS_ROUTE}?sort=-Title&q=First`,
    body: { sort: '-Title', q: 'First' },
  },
  { scenario: 'a bare list', route: RECORDS_ROUTE, body: {} },
])('Export posts $scenario and saves the answer as a file', async ({ route, body }) => {
  const save = installSave();
  const { calls } = await boot(route, [], (call) => (isExport(call) ? csvAnswer() : undefined));
  await waitForBodyRows();
  await userEvent.click(await screen.findByRole('button', { name: 'Export to CSV' }));
  await waitFor(() => expect(save.clicked).toHaveLength(1));
  const exports = calls.filter(isExport);
  expect(exports).toHaveLength(1);
  expect(exports[0].method).toBe('POST');
  expect(exports[0].body).toEqual(body);
  expect(exports[0].headers.get('X-SecurityID')).not.toBeNull();
  expect(save.createObjectURL).toHaveBeenCalledTimes(1);
  const blob = save.createObjectURL.mock.calls[0][0];
  expect(blob).toBeInstanceOf(Blob);
  expect(stripBom(await readBlob(blob))).toBe(stripBom(CSV));
  expect(save.clicked[0].href).toBe('blob:export-1');
  expect(save.clicked[0].download).toBe(CSV_FILE);
  await waitFor(() => expect(document.body.querySelector('a[download]')).toBeNull());
  expect(save.revokeObjectURL).toHaveBeenCalledWith('blob:export-1');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(bodyRows()).toHaveLength(2);
});

test('a failed export shows the recorded error messages in an alert and saves nothing', async () => {
  const EXPORT_ERROR = readFixture<{ errors: { code: string; value: string }[] }>(
    'error.fields-records-export-invalid-sort',
  );
  const save = installSave();
  await boot(RECORDS_ROUTE, [], (call) => (isExport(call) ? json(400, EXPORT_ERROR) : undefined));
  await waitForBodyRows();
  await userEvent.click(await screen.findByRole('button', { name: 'Export to CSV' }));
  const alert = await screen.findByRole('alert');
  expect(EXPORT_ERROR.errors.length).toBeGreaterThanOrEqual(1);
  expect(EXPORT_ERROR.errors[0].code).toBe('invalid_sort');
  EXPORT_ERROR.errors.forEach((error) => expect(alert.textContent).toContain(error.value));
  expect(save.createObjectURL).not.toHaveBeenCalled();
  expect(save.clicked).toHaveLength(0);
  expect(bodyRows()).toHaveLength(2);
});

test('Print reads every page at limit=100 with the current sort and search, renders the title and rows, then prints', async () => {
  let atPrint: number | null = null;
  window.print = vi.fn(() => {
    atPrint = printContainer() ? document.querySelectorAll('.list-print tbody tr').length : -1;
  });
  const { calls } = await boot(`${RECORDS_ROUTE}?sort=-Title&q=First`);
  await waitForBodyRows();
  const captionText = screen.getByRole('table').querySelector('caption')!.textContent;
  await userEvent.click(await screen.findByRole('button', { name: 'Print' }));
  await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1));
  const reads = calls.filter((call) => call.method === 'GET' && isPrintRead(call));
  expect(reads).toHaveLength(1);
  expect(reads[0].params.get('offset')).toBe('0');
  expect(reads[0].params.get('sort')).toBe('-Title');
  expect(reads[0].params.get('q')).toBe('First');
  expect(atPrint).toBe(2);
  const container = printContainer()!;
  expect(container.parentElement).toBe(document.body);
  const scope = within(container);
  expect(scope.getByRole('heading').textContent).toBe(captionText);
  expect(scope.getAllByRole('columnheader').map((header) => header.textContent)).toEqual([
    'Title',
    'Description',
  ]);
  expect(cellTexts(container)).toEqual([
    ['First record', 'The first record'],
    ['Second record', ''],
  ]);
  expect(scope.queryAllByRole('link')).toHaveLength(0);
  const printed = scope.getByText(/^Printed at /);
  expect(printed.textContent).toContain(String(new Date().getFullYear()));
  expect(container.textContent).not.toContain('Only the first');
  expect(window.print).toHaveBeenCalledTimes(1);
});

test('the print container is removed after the afterprint event', async () => {
  window.print = vi.fn();
  await boot();
  await waitForBodyRows();
  await userEvent.click(await screen.findByRole('button', { name: 'Print' }));
  await waitFor(() => expect(window.print).toHaveBeenCalled());
  expect(printContainer()).not.toBeNull();
  act(() => {
    window.dispatchEvent(new Event('afterprint'));
  });
  await waitFor(() => expect(printContainer()).toBeNull());
  expect(bodyRows()).toHaveLength(2);
});

test('over 1,000 rows Print reads ten pages, prints 1,000 rows and says how many it printed', async () => {
  window.print = vi.fn();
  const { calls } = await boot(RECORDS_ROUTE, [], (call) => {
    if (call.method !== 'GET' || !isPrintRead(call)) {
      return undefined;
    }
    const offset = Number(call.params.get('offset') ?? 0);
    return json(200, {
      ...LIST,
      total: 1500,
      limit: 100,
      offset,
      items: Array.from({ length: 100 }, (_, index) => ({
        ...LIST.items[0],
        ID: offset + index + 1,
        Title: `Row ${offset + index + 1}`,
      })),
    });
  });
  await waitForBodyRows();
  await userEvent.click(await screen.findByRole('button', { name: 'Print' }));
  await waitFor(() => expect(window.print).toHaveBeenCalledTimes(1), { timeout: 10000 });
  const reads = calls.filter((call) => call.method === 'GET' && isPrintRead(call));
  expect(reads.map((call) => call.params.get('offset'))).toEqual(
    Array.from({ length: 10 }, (_, index) => String(index * 100)),
  );
  const container = printContainer()!;
  const rows = cellTexts(container);
  expect(rows).toHaveLength(1000);
  expect(rows[0][0]).toBe('Row 1');
  expect(rows[999][0]).toBe('Row 1000');
  expect(container.textContent).toContain('Only the first 1000 of 1500 items are printed.');
}, 20000);

test('the print CSS shows the print container alone under @media print', () => {
  const stylesDir = resolve(import.meta.dirname, '../../../../styles/shell');
  const gridDir = resolve(import.meta.dirname, '..');
  const index = readFileSync(resolve(stylesDir, 'index.css'), 'utf8');
  const files = readdirSync(gridDir).filter((file) => file.endsWith('.css'));
  const css = files.map((file) => readFileSync(resolve(gridDir, file), 'utf8')).join('\n');
  const start = css.indexOf('@media print');
  expect(start).toBeGreaterThanOrEqual(0);
  expect(css.slice(start)).toContain('.list-print');
  files
    .filter((file) => readFileSync(resolve(gridDir, file), 'utf8').includes('@media print'))
    .forEach((file) =>
      expect(index).toContain(`@import url('../../containers/AdminShell/grid/${file}');`),
    );
  expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
});

test('Export to CSV reads the list no more', async () => {
  const { clicked } = installSave();
  const { calls } = await boot(RECORDS_ROUTE, [], (call) =>
    isExport(call) ? csvAnswer() : undefined,
  );
  await waitForBodyRows();
  const listReads = () =>
    calls.filter((call) => call.method === 'GET' && call.pathname === RECORDS_PATH).length;
  const before = listReads();
  await userEvent.click(await screen.findByRole('button', { name: 'Export to CSV' }));
  await waitFor(() => expect(clicked).toHaveLength(1));
  await flush();
  expect(listReads()).toBe(before);
});
