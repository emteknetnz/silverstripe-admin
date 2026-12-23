import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { ApiRoot, PagedList } from '../../../../contract/types';
import {
  API_URL,
  FIELDS,
  LAYOUTS,
  RECORDS,
  ROOT,
  addressOf,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../../esm/tests/shellHarness';
import {
  EDIT,
  RECORD,
  answer,
  answerKey,
  seedFreshFieldFiles,
  type Answers,
} from '../../tests/recordFixtures';

beforeEach(resetShellDom);

afterEach(restoreShell);

const RECORDS_PATH = addressOf(RECORDS);
const LAYOUTS_PATH = addressOf(LAYOUTS);
const LIST = readFixture<PagedList>('paged-list.fields-records');
const [FIRST, SECOND] = LIST.items;
const RECORDS_TITLE = FIELDS.resources?.[0].title;
const LAYOUTS_TITLE = FIELDS.resources?.[1].title;
const RECORDS_COLUMNS = ROOT.modules.admin.resources[RECORDS].columns;

type Options = {
  answer?: (query: URLSearchParams) => PagedList | Promise<PagedList>;
  layoutsAnswer?: PagedList;
  descriptionSortable?: boolean;
};

const boot = async (path: string, options: Options = {}) => {
  const shell = installShell(path);
  if (options.descriptionSortable !== undefined) {
    const { admin } = ROOT.modules;
    const root: ApiRoot = {
      ...ROOT,
      modules: {
        ...ROOT.modules,
        admin: {
          resources: {
            ...admin.resources,
            [RECORDS]: {
              ...admin.resources[RECORDS],
              columns: RECORDS_COLUMNS.map((column) =>
                column.name === 'Description'
                  ? { ...column, sortable: options.descriptionSortable! }
                  : column,
              ),
            },
          },
        },
      },
    };
    shell.answerWith(API_URL, () => json(200, root));
  }
  const requests: URL[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    const isRecords = url.pathname === RECORDS_PATH;
    const isLayouts = url.pathname === LAYOUTS_PATH;
    if (!isRecords && !isLayouts) {
      return original!(input, init);
    }
    requests.push(url);
    const body = isLayouts
      ? (options.layoutsAnswer ?? LIST)
      : await (options.answer ?? (() => LIST))(url.searchParams);
    return json(200, { ...body, offset: Number(url.searchParams.get('offset') ?? 0) });
  });
  const { bootShell } = await import('../../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { shell, requests };
};

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForBodyRows = (count = 2) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const textsOf = (elements: HTMLElement[]) => elements.map((element) => element.textContent);

const headerOf = (title: string) =>
  screen.getAllByRole('columnheader').find((header) => header.textContent?.trim() === title)!;

const actionsHeader = () => screen.getAllByRole('columnheader').at(-1)!;

const firstLinkText = () => within(bodyRows()[0]).getByRole('link').textContent;

const lastOf = (requests: URL[]) => requests[requests.length - 1];

const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;

test('the caption is the resource title and the headers are the columns plus an empty actions header', async () => {
  await boot(RECORDS_ROUTE);
  await waitForBodyRows();
  const table = screen.getByRole('table', { name: RECORDS_TITLE });
  const caption = table.querySelector('caption')!;
  expect(caption.textContent).toBe(RECORDS_TITLE);
  expect(caption.tabIndex).toBe(-1);
  const headers = screen.getAllByRole('columnheader');
  expect(headers).toHaveLength(3);
  expect(textsOf(headers)).toEqual(['Title', 'Description', '']);
  headers.forEach((header) => {
    expect(header.tagName).toBe('TH');
    expect(header.getAttribute('scope')).toBe('col');
  });
  expect(within(actionsHeader()).queryByRole('button')).toBeNull();
});

test.each([
  { path: FIELDS.url, title: RECORDS_TITLE },
  { path: RECORDS_ROUTE, title: RECORDS_TITLE },
  { path: `${FIELDS.url}${LAYOUTS}/`, title: LAYOUTS_TITLE },
])('the caption is "$title" at $path', async ({ path, title }) => {
  await boot(path, { layoutsAnswer: { ...LIST, items: [FIRST], total: 1 } });
  await waitFor(() => expect(bodyRows().length).toBeGreaterThan(0));
  const table = screen.getByRole('table', { name: title });
  expect(table.querySelector('caption')!.textContent).toBe(title);
});

test('a sortable header is a button in a th with aria-sort none and the first request has no sort', async () => {
  const { requests } = await boot(RECORDS_ROUTE);
  await waitForBodyRows();
  ['Title', 'Description'].forEach((title) => {
    const header = headerOf(title);
    expect(header.getAttribute('aria-sort')).toBe('none');
    const button = within(header).getByRole('button', { name: title });
    expect(button.getAttribute('type')).toBe('button');
  });
  expect(actionsHeader().hasAttribute('aria-sort')).toBe(false);
  expect(requests).toHaveLength(1);
  expect(requests[0].searchParams.get('limit')).toBe('20');
  expect(requests[0].searchParams.get('offset')).toBe('0');
  expect(requests[0].searchParams.has('sort')).toBe(false);
  expect(requests[0].searchParams.has('q')).toBe(false);
});

test('the sort cycle on one column runs ascending, descending, ascending', async () => {
  const { requests } = await boot(RECORDS_ROUTE, {
    answer: (query) =>
      query.get('sort') === '-Title' ? { ...LIST, items: [SECOND, FIRST] } : LIST,
  });
  await waitForBodyRows();
  const expectDescriptionUnsorted = () =>
    expect(headerOf('Description').getAttribute('aria-sort')).toBe('none');
  const steps = [
    { aria: 'ascending', sort: 'Title', first: FIRST.Title },
    { aria: 'descending', sort: '-Title', first: SECOND.Title },
    { aria: 'ascending', sort: 'Title', first: FIRST.Title },
  ];
  for (const step of steps) {
    await userEvent.click(within(headerOf('Title')).getByRole('button', { name: 'Title' }));
    await waitFor(() => expect(lastOf(requests).searchParams.get('sort')).toBe(step.sort));
    await waitFor(() => expect(headerOf('Title').getAttribute('aria-sort')).toBe(step.aria));
    await waitFor(() => expect(firstLinkText()).toBe(step.first));
    const last = lastOf(requests);
    expect(last.searchParams.get('offset')).toBe('0');
    expect(last.searchParams.get('limit')).toBe('20');
    expect(last.searchParams.has('q')).toBe(false);
    expectDescriptionUnsorted();
    expect(within(headerOf('Title')).getByRole('button', { name: 'Title' })).toBeTruthy();
  }
});

test('sorting a second column resets the first to none and sends only the second', async () => {
  const { requests } = await boot(RECORDS_ROUTE);
  await waitForBodyRows();
  await userEvent.click(within(headerOf('Title')).getByRole('button', { name: 'Title' }));
  await waitFor(() => expect(lastOf(requests).searchParams.get('sort')).toBe('Title'));
  await userEvent.click(
    within(headerOf('Description')).getByRole('button', { name: 'Description' }),
  );
  await waitFor(() => expect(lastOf(requests).searchParams.get('sort')).toBe('Description'));
  expect(headerOf('Description').getAttribute('aria-sort')).toBe('ascending');
  expect(headerOf('Title').getAttribute('aria-sort')).toBe('none');
  expect(lastOf(requests).searchParams.getAll('sort')).toEqual(['Description']);
  expect(lastOf(requests).searchParams.get('offset')).toBe('0');
});

test('a non-sortable column has plain header text, no button and no aria-sort', async () => {
  await boot(RECORDS_ROUTE, { descriptionSortable: false });
  await waitForBodyRows();
  const description = headerOf('Description');
  expect(description.textContent).toBe('Description');
  expect(within(description).queryByRole('button')).toBeNull();
  expect(description.hasAttribute('aria-sort')).toBe(false);
  const title = headerOf('Title');
  expect(within(title).getByRole('button', { name: 'Title' })).toBeTruthy();
  expect(title.getAttribute('aria-sort')).toBe('none');
  expect(screen.queryAllByRole('button', { name: 'Description' })).toEqual([]);
});

test.each([
  {
    scenario: 'a missing key',
    items: [
      FIRST,
      Object.fromEntries(Object.entries(SECOND).filter(([key]) => key !== 'Description')),
    ],
  },
  { scenario: 'a null value', items: LIST.items },
])(
  'a row has one cell per column plus the actions cell, empty for $scenario',
  async ({ items }) => {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-type-assertion -- the missing-key row is a deliberately malformed item
    await boot(RECORDS_ROUTE, { answer: () => ({ ...LIST, items }) as PagedList });
    await waitForBodyRows();
    const rows = bodyRows();
    expect(rows).toHaveLength(2);
    rows.forEach((row) => {
      expect(within(row).getAllByRole('cell')).toHaveLength(RECORDS_COLUMNS.length + 1);
    });
    const first = within(rows[0]).getAllByRole('cell');
    expect(textsOf(first.slice(0, 2))).toEqual(['First record', 'The first record']);
    const second = within(rows[1]).getAllByRole('cell');
    expect(textsOf(second.slice(0, 2))).toEqual(['Second record', '']);
  },
);

test('the first cell is a router link to the edit page', async () => {
  const { shell } = await boot(RECORDS_ROUTE);
  await waitForBodyRows();
  bodyRows().forEach((row, index) => {
    const item = LIST.items[index];
    const cells = within(row).getAllByRole('cell');
    const links = within(cells[0]).getAllByRole('link');
    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toBe(`${RECORDS_ROUTE}${item.ID}`);
    expect(links[0].textContent).toBe(item.Title);
    cells.slice(1).forEach((cell) => expect(within(cell).queryAllByRole('link')).toEqual([]));
  });
  const answers: Answers = {
    [answerKey('GET', `${RECORDS_PATH}/${FIRST.ID}`)]: answer(RECORD),
    [answerKey('GET', `${RECORDS_PATH}/${FIRST.ID}/schema`)]: answer(EDIT),
  };
  const listing = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation((input, init) => {
    const reply = answers[answerKey(init?.method ?? 'GET', urlOf(input))];
    return reply ? Promise.resolve(reply()) : listing!(input, init);
  });
  await seedFreshFieldFiles(EDIT);
  await userEvent.click(screen.getByRole('link', { name: String(FIRST.Title) }));
  await waitFor(() => expect(window.location.pathname).toBe(`${RECORDS_ROUTE}${FIRST.ID}`));
  expect(shell.rootCalls()).toBe(1);
});

test('an empty list shows one No items cell spanning every column', async () => {
  await boot(RECORDS_ROUTE, { answer: () => ({ ...LIST, items: [], total: 0 }) });
  const table = await screen.findByRole('table', { name: RECORDS_TITLE });
  await waitFor(() => expect(bodyRows()).toHaveLength(1));
  const cells = within(bodyRows()[0]).getAllByRole('cell');
  expect(cells).toHaveLength(1);
  expect(cells[0].textContent).toBe('No items');
  expect(cells[0]).toHaveProperty('colSpan', 3);
  expect(within(table).queryAllByRole('link', { name: /record/ })).toEqual([]);
});

test('the rows on screen stay while a sorted list loads', async () => {
  let release: (list: PagedList) => void = () => {};
  const pending = new Promise<PagedList>((resolveList) => {
    release = resolveList;
  });
  const { requests } = await boot(RECORDS_ROUTE, {
    answer: (query) => (query.get('sort') === 'Title' ? pending : LIST),
  });
  await waitForBodyRows();
  await userEvent.click(within(headerOf('Title')).getByRole('button', { name: 'Title' }));
  await waitFor(() =>
    expect(requests.some((url) => url.searchParams.get('sort') === 'Title')).toBe(true),
  );
  expect(bodyRows()).toHaveLength(2);
  expect(screen.getByRole('link', { name: 'First record' })).toBeTruthy();
  expect(screen.queryByText('Loading...')).toBeNull();
  act(() => {
    release(LIST);
  });
});

test('the grid CSS puts the caption on top with a focus ring outline and is imported by the shell index', () => {
  const stylesDir = resolve(import.meta.dirname, '../../../../styles/shell');
  const gridDir = resolve(import.meta.dirname, '..');
  const index = readFileSync(resolve(stylesDir, 'index.css'), 'utf8');
  expect(index).toContain("@import url('../../containers/AdminShell/grid/ListGrid.css');");
  const files = readdirSync(gridDir).filter((file) => file.endsWith('.css'));
  expect(files).toContain('ListGrid.css');
  const css = files.map((file) => readFileSync(resolve(gridDir, file), 'utf8')).join('\n');
  expect(css).toContain('caption-side: top');
  const focusRule = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].find(
    ([, selector]) =>
      selector.includes('caption') &&
      selector.includes(':focus') &&
      !selector.includes(':focus-visible'),
  );
  expect(focusRule).toBeTruthy();
  expect(focusRule![2]).toContain('outline');
  expect(focusRule![2]).toContain('var(--ss-focus-ring)');
  expect(css).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/);
  [...css.matchAll(/content:\s*([^;]+);/g)].forEach(([, value]) => {
    if (/["'][^"']+["']/.test(value)) {
      expect(value.trim()).toMatch(/\/\s*(""|'')$/);
    }
  });
});

test('a list query that is replaced aborts its request', async () => {
  const never = new Promise<PagedList>(() => {});
  const { shell } = await boot(RECORDS_ROUTE, {
    answer: (query) => (query.has('sort') ? never : LIST),
  });
  await waitForBodyRows();
  const titleButton = () => within(headerOf('Title')).getByRole('button', { name: 'Title' });
  await userEvent.click(titleButton());
  const listCalls = () =>
    shell.fetchMock.mock.calls.filter(
      ([input]) => new URL(urlOf(input), 'http://x').pathname === RECORDS_PATH,
    );
  await waitFor(() => expect(listCalls()).toHaveLength(2));
  await userEvent.click(titleButton());
  await waitFor(() => expect(listCalls()).toHaveLength(3));
  const signals = listCalls().map(([, init]) => init?.signal);
  signals.forEach((signal) => expect(signal).toBeInstanceOf(AbortSignal));
  expect(signals[0]?.aborted).toBe(false);
  expect(signals[1]?.aborted).toBe(true);
});
