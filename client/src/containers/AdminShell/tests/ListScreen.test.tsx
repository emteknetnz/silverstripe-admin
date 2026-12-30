import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRoot, PagedList } from '../../../contract/types';
import {
  API_URL,
  FIELDS,
  LAYOUTS,
  MENU,
  MENU_URL,
  RECORDS,
  ROOT,
  SCREEN_NOT_YET,
  NOT_FOUND,
  addressOf,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../esm/tests/shellHarness';

import {
  EDIT,
  RECORD,
  answer,
  answerKey,
  seedFreshFieldFiles,
  type Answers,
} from './recordFixtures';

beforeEach(resetShellDom);

afterEach(restoreShell);

const RECORDS_PATH = addressOf(RECORDS);
const LAYOUTS_PATH = addressOf(LAYOUTS);
const LIST = readFixture<PagedList>('paged-list.fields-records');
const VALIDATION = readFixture<{ errors: { value: string }[] }>('error.validation');
const RECORDS_COLUMNS = ROOT.modules.admin.resources[RECORDS].columns;
const [FIRST, SECOND] = LIST.items;

type Options = {
  rootCanCreate?: boolean;
  answer?: (query: URLSearchParams) => PagedList;
  tags?: PagedList;
  errorStatus?: number;
};

const boot = async (path: string, options: Options = {}) => {
  const shell = installShell(path);
  if (options.rootCanCreate !== undefined) {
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
              can: { view: true, create: options.rootCanCreate },
            },
          },
        },
      },
    };
    shell.answerWith(API_URL, () => json(200, root));
  }
  const requests: URL[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation((input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    const isRecords = url.pathname === RECORDS_PATH;
    const isLayouts = url.pathname === LAYOUTS_PATH;
    if (!isRecords && !isLayouts) {
      return original!(input, init);
    }
    requests.push(url);
    if (options.errorStatus) {
      return Promise.resolve(json(options.errorStatus, VALIDATION));
    }
    const answer = isLayouts
      ? (options.tags ?? LIST)
      : (options.answer ?? (() => LIST))(url.searchParams);
    return Promise.resolve(
      json(200, { ...answer, offset: Number(url.searchParams.get('offset') ?? 0) }),
    );
  });
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { shell, requests };
};

const queryOf = (url: URL) => url.searchParams.get('q') ?? '';

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForBodyRows = (count = 2) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const textsOf = (elements: HTMLElement[]) => elements.map((element) => element.textContent);

const BARE_AND_NAMED = [FIELDS.url, `${FIELDS.url}${RECORDS}/`];

const isDisabled = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name }).disabled;

test('the bare section requests the first resource list with paging parameters', async () => {
  const { requests } = await boot(FIELDS.url);
  await waitForBodyRows();
  expect(requests).toHaveLength(1);
  expect(requests[0].pathname).toBe(RECORDS_PATH);
  expect(requests[0].searchParams.get('limit')).toBe('20');
  expect(requests[0].searchParams.get('offset')).toBe('0');
  expect(queryOf(requests[0])).toBe('');
  expect(requests.some((url) => url.pathname.includes(FIELDS.url))).toBe(false);
});

test('the columns come from the API root in its order and nothing else shows', async () => {
  await boot(`${FIELDS.url}${RECORDS}/`);
  await waitForBodyRows();
  expect(textsOf(screen.getAllByRole('columnheader'))).toEqual([
    ...RECORDS_COLUMNS.map((column) => column.title),
    '',
  ]);
  const rows = bodyRows();
  expect(textsOf(within(rows[0]).getAllByRole('cell').slice(0, -1))).toEqual([
    FIRST.Title,
    FIRST.Description,
  ]);
  expect(textsOf(within(rows[1]).getAllByRole('cell').slice(0, -1))).toEqual([SECOND.Title, '']);
  expect(screen.queryByText(String(FIRST.meta.className))).toBeNull();
});

test.each(BARE_AND_NAMED)(
  'each row first column links to the record edit URL at %s',
  async (path) => {
    await boot(path);
    await waitForBodyRows();
    const rows = bodyRows();
    const expected = LIST.items.map((item) => ({
      name: item.Title,
      href: `${FIELDS.url}${RECORDS}/${item.ID}`,
    }));
    rows.forEach((row, index) => {
      const link = within(row).getByRole('link');
      expect(within(row).getAllByRole('link')).toHaveLength(1);
      expect(within(within(row).getAllByRole('cell')[0]).getByRole('link')).toBe(link);
      expect(link.textContent).toBe(expected[index].name);
      expect(link.getAttribute('href')).toBe(expected[index].href);
    });
  },
);

test('a row link is a router link to the record screen', async () => {
  const { shell } = await boot(`${FIELDS.url}${RECORDS}/`);
  await waitForBodyRows();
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
  await waitFor(() => expect(window.location.pathname).toBe(`${FIELDS.url}${RECORDS}/${FIRST.ID}`));
  const main = screen.getByRole('main');
  expect(
    await within(main).findByRole('heading', { level: 1, name: String(RECORD.Title) }),
  ).toBeTruthy();
  expect(within(main).queryByText(SCREEN_NOT_YET)).toBeNull();
  expect(shell.rootCalls()).toBe(1);
});

test('the second resource lists its own address and columns', async () => {
  const { requests } = await boot(`${FIELDS.url}${LAYOUTS}/`, {
    tags: { ...LIST, items: [FIRST], total: 1 },
  });
  await waitForBodyRows(1);
  expect(requests.length).toBeGreaterThan(0);
  expect(requests.every((url) => url.pathname === LAYOUTS_PATH)).toBe(true);
  expect(textsOf(screen.getAllByRole('columnheader'))).toEqual([
    ...ROOT.modules.admin.resources[LAYOUTS].columns.map((column) => column.title),
    '',
  ]);
  const row = bodyRows()[0];
  const link = within(row).getByRole('link', { name: String(FIRST.Title) });
  expect(within(row).getAllByRole('link')).toHaveLength(1);
  expect(link.getAttribute('href')).toBe(`${FIELDS.url}${LAYOUTS}/${FIRST.ID}`);
});

test.each(BARE_AND_NAMED)(
  'the Add link shows when the list can.create is true at %s',
  async (path) => {
    await boot(path, { rootCanCreate: false });
    await waitForBodyRows();
    const link = screen.getByRole('link', { name: /^Add/ });
    expect(link.getAttribute('href')).toBe(`${FIELDS.url}${RECORDS}/new`);
  },
);

test.each([
  {
    scenario: 'can.create is false',
    can: { view: true, create: false },
  },
  { scenario: 'can is missing', can: undefined },
])('the Add link is absent when the list $scenario', async ({ can }) => {
  await boot(`${FIELDS.url}${RECORDS}/`, {
    rootCanCreate: true,
    answer: () => ({ ...LIST, can }),
  });
  await waitForBodyRows();
  expect(screen.queryByRole('link', { name: /^Add/ })).toBeNull();
  expect(screen.getAllByRole('link', { name: /^(First|Second) record$/ })).toHaveLength(2);
});

test('a search sends q and shows the searched rows', async () => {
  const { requests } = await boot(`${FIELDS.url}${RECORDS}/`, {
    answer: (query) =>
      query.get('q') === 'second' ? { ...LIST, items: [SECOND], total: 1 } : LIST,
  });
  await waitForBodyRows();
  expect(screen.getAllByRole('searchbox')).toHaveLength(1);
  const searchbox = screen.getByRole('searchbox', { name: /\S/ });
  await userEvent.type(searchbox, 'second{Enter}');
  await waitForBodyRows(1);
  const last = requests[requests.length - 1];
  expect(queryOf(last)).toBe('second');
  expect(last.searchParams.get('offset')).toBe('0');
  expect(last.searchParams.get('limit')).toBe('20');
  const link = within(bodyRows()[0]).getByRole('link', { name: String(SECOND.Title) });
  expect(link.getAttribute('href')).toBe(`${FIELDS.url}${RECORDS}/${SECOND.ID}`);
  expect(screen.queryByRole('link', { name: String(FIRST.Title) })).toBeNull();
});

test('a search goes back to the first page and paging keeps the search', async () => {
  const { requests } = await boot(`${FIELDS.url}${RECORDS}/`, {
    answer: () => ({ ...LIST, total: 45 }),
  });
  await waitForBodyRows();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get('offset')).toBe('20'));
  await userEvent.type(screen.getByRole('searchbox'), 'lamp');
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(queryOf(requests.at(-1)!)).toBe('lamp'));
  expect(requests.at(-1)?.searchParams.get('offset')).toBe('0');
  await waitFor(() => expect(isDisabled('Next')).toBe(false));
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get('offset')).toBe('20'));
  expect(queryOf(requests.at(-1)!)).toBe('lamp');
  expect(requests.every((url) => url.searchParams.get('limit') === '20')).toBe(true);
});

test('Previous and Next page by 20 and show the total', async () => {
  const { requests } = await boot(`${FIELDS.url}${RECORDS}/`, {
    answer: () => ({ ...LIST, total: 45 }),
  });
  await waitForBodyRows();
  expect(isDisabled('Previous')).toBe(true);
  expect(isDisabled('Next')).toBe(false);
  expect(screen.getByText(/\b45\b/)).toBeTruthy();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get('offset')).toBe('20'));
  await waitForBodyRows();
  expect(isDisabled('Previous')).toBe(false);
  expect(isDisabled('Next')).toBe(false);
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get('offset')).toBe('40'));
  await waitFor(() => expect(isDisabled('Next')).toBe(true));
  expect(isDisabled('Previous')).toBe(false);
  await userEvent.click(screen.getByRole('button', { name: 'Previous' }));
  await waitFor(() => expect(requests.at(-1)?.searchParams.get('offset')).toBe('20'));
  expect(requests.every((url) => url.searchParams.get('limit') === '20')).toBe(true);
});

test.each([
  {
    scenario: 'a full single page',
    items: LIST.items,
    total: 20,
    rows: 2,
    line: 'Showing 1 to 2 of 20',
  },
  { scenario: 'an empty list', items: [], total: 0, rows: 1, line: null },
])('paging is disabled at both ends for $scenario', async ({ items, total, rows, line }) => {
  const { requests } = await boot(`${FIELDS.url}${RECORDS}/`, {
    answer: () => ({ ...LIST, items, total }),
  });
  await screen.findByRole('button', { name: 'Next' });
  await waitFor(() => expect(requests).toHaveLength(1));
  await waitFor(() => expect(bodyRows()).toHaveLength(rows));
  expect(isDisabled('Previous')).toBe(true);
  expect(isDisabled('Next')).toBe(true);
  expect(requests).toHaveLength(1);
  if (total === 0) {
    expect(
      within(bodyRows()[0])
        .getAllByRole('cell')
        .map((cell) => cell.textContent),
    ).toEqual(['No items']);
  }
  if (line) {
    expect(screen.getByText(line)).toBeTruthy();
  } else {
    expect(screen.queryByText(/^Showing /)).toBeNull();
  }
});

test('an error answer shows its message once with no retry', async () => {
  const { shell, requests } = await boot(`${FIELDS.url}${RECORDS}/`, {
    errorStatus: 403,
  });
  await shell.waitForReady();
  const main = screen.getByRole('main');
  const alert = await within(main).findByRole('alert');
  expect(alert.textContent).toContain(VALIDATION.errors[0].value);
  expect(requests).toHaveLength(1);
  expect(screen.queryByRole('table')).toBeNull();
  expect(screen.queryByText(NOT_FOUND)).toBeNull();
});

test('the list takes its module from the menu resource, not the first root module with the name', async () => {
  const shell = installShell(`${FIELDS.url}${RECORDS}/`);
  const decoyRoot: ApiRoot = {
    ...ROOT,
    modules: {
      decoy: {
        resources: {
          [RECORDS]: {
            ...ROOT.modules.admin.resources[RECORDS],
            columns: [{ ...RECORDS_COLUMNS[0], title: 'Decoy column' }],
          },
        },
      },
      ...ROOT.modules,
    },
  };
  shell.answerWith(API_URL, () => json(200, decoyRoot));
  const paths: string[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation((input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    if (url.pathname.startsWith(`${API_URL}/decoy/`) || url.pathname === RECORDS_PATH) {
      paths.push(url.pathname);
      return Promise.resolve(json(200, { ...LIST, offset: 0 }));
    }
    return original!(input, init);
  });
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  await waitForBodyRows();
  expect(paths.length).toBeGreaterThan(0);
  expect(paths.every((path) => path === RECORDS_PATH)).toBe(true);
  expect(textsOf(screen.getAllByRole('columnheader'))).toEqual([
    ...RECORDS_COLUMNS.map((column) => column.title),
    '',
  ]);
  expect(screen.queryByText('Decoy column')).toBeNull();
});

test('a list resource whose menu module the API root does not list shows not found', async () => {
  const shell = installShell(`${FIELDS.url}${RECORDS}/`);
  const menu = {
    ...MENU,
    items: MENU.items.map((item) =>
      item === FIELDS
        ? {
            ...item,
            resources: item.resources?.map((resource, index) =>
              index === 0 ? { ...resource, module: 'elsewhere' } : resource,
            ),
          }
        : item,
    ),
  };
  shell.answerWith(MENU_URL, () => json(200, menu));
  const { bootShell } = await import('../../../esm/bootShell');
  act(() => bootShell());
  await shell.waitForReady();
  const main = screen.getByRole('main');
  expect(await within(main).findByText(NOT_FOUND)).toBeTruthy();
  expect(screen.queryByRole('table')).toBeNull();
  const paths = shell.fetchMock.mock.calls.map(
    ([input]) => new URL(urlOf(input), 'http://x').pathname,
  );
  expect(
    paths.some((path) => path === RECORDS_PATH || path.startsWith(`${API_URL}/elsewhere/`)),
  ).toBe(false);
});

test.each([
  { path: FIELDS.url, title: 'Fields Records' },
  { path: `${FIELDS.url}${RECORDS}/`, title: 'Fields Records' },
  { path: `${FIELDS.url}${LAYOUTS}/`, title: 'Fields Layout Records' },
])('the list screen at $path sets the browser title and holds one h1', async ({ path, title }) => {
  document.title = 'Admin';
  await boot(path);
  await waitForBodyRows();
  await waitFor(() => expect(document.title).toBe(title));
  const headings = screen.getAllByRole('heading', { level: 1 });
  expect(headings).toHaveLength(1);
  expect(headings[0].textContent).toBe(title);
});

test('a list that fails to load shows its message inside the screen, which stays', async () => {
  const { shell } = await boot(`${FIELDS.url}${RECORDS}/`, { errorStatus: 500 });
  await shell.waitForReady();
  const main = screen.getByRole('main');
  const alert = await within(main).findByRole('alert');
  expect(alert.textContent).toContain(VALIDATION.errors[0].value);
  expect(within(main).getByRole('heading', { level: 1 }).textContent).toBe('Fields Records');
  expect(screen.queryByRole('table')).toBeNull();
  const menuLinks = screen
    .getAllByRole('link')
    .filter((link) => link.getAttribute('href') === FIELDS.url && !main.contains(link));
  expect(menuLinks.length).toBeGreaterThan(0);
});
