import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { PagedList } from '../../../../contract/types';
import {
  FIELDS,
  LAYOUTS,
  RECORDS,
  addressOf,
  flush,
  installShell,
  json,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../../esm/tests/shellHarness';

beforeEach(resetShellDom);

afterEach(restoreShell);

const RECORDS_PATH = addressOf(RECORDS);
const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;
const LAYOUTS_PATH = addressOf(LAYOUTS);
const RECORDS_TITLE = FIELDS.resources?.[0].title;
const LAYOUTS_TITLE = FIELDS.resources![1].title;
const LIST = readFixture<PagedList>('paged-list.fields-records');
const PAGED = { ...LIST, total: 45 };
const [FIRST] = LIST.items;

type Options = {
  answer?: (query: URLSearchParams) => PagedList;
  onDelete?: () => void;
};

const boot = async (path: string, options: Options = {}) => {
  const shell = installShell(path);
  const requests: URL[] = [];
  const layoutRequests: URL[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
    if (init?.method === 'DELETE' && url.pathname.startsWith(`${RECORDS_PATH}/`)) {
      options.onDelete?.();
      return new Response(null, { status: 204 });
    }
    if (url.pathname === LAYOUTS_PATH) {
      layoutRequests.push(url);
      return json(200, { ...LIST, offset: Number(url.searchParams.get('offset') ?? 0) });
    }
    if (url.pathname !== RECORDS_PATH) {
      return original!(input, init);
    }
    requests.push(url);
    const reply = (options.answer ?? (() => LIST))(url.searchParams);
    return json(200, { ...reply, offset: Number(url.searchParams.get('offset') ?? 0) });
  });
  const { bootShell } = await import('../../../../esm/bootShell');
  act(() => {
    bootShell();
  });
  return { shell, requests, layoutRequests };
};

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForBodyRows = (count = 2) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const headerOf = (title: string) =>
  screen.getAllByRole('columnheader').find((header) => header.textContent?.trim() === title)!;

const lastOf = (requests: URL[]) => requests[requests.length - 1];

const search = async (text: string) => {
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), text);
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
};

const isDisabled = (name: string) =>
  screen.getByRole<HTMLButtonElement>('button', { name }).disabled;

const click = (name: string) => userEvent.click(screen.getByRole('button', { name }));

const waitForLine = (line: string) => waitFor(() => expect(screen.getByText(line)).toBeTruthy());

const waitForOffset = (requests: URL[], offset: string) =>
  waitFor(() => expect(lastOf(requests).searchParams.get('offset')).toBe(offset));

test('the first page shows the Showing line with Previous disabled and no records line', async () => {
  const { requests } = await boot(RECORDS_ROUTE, { answer: () => PAGED });
  await waitForBodyRows();
  expect(screen.getByText('Showing 1 to 2 of 45')).toBeTruthy();
  expect(isDisabled('Previous')).toBe(true);
  expect(isDisabled('Next')).toBe(false);
  expect(screen.queryByText('45 records')).toBeNull();
  expect(requests).toHaveLength(1);
  expect(requests[0].searchParams.get('offset')).toBe('0');
  expect(requests[0].searchParams.get('limit')).toBe('20');
});

test('Next sends offset 20 then 40, then is disabled, and the line follows the page', async () => {
  const { requests } = await boot(RECORDS_ROUTE, { answer: () => PAGED });
  await waitForBodyRows();
  await click('Next');
  await waitForLine('Showing 21 to 22 of 45');
  expect(lastOf(requests).searchParams.get('offset')).toBe('20');
  expect(lastOf(requests).searchParams.get('limit')).toBe('20');
  expect(isDisabled('Previous')).toBe(false);
  expect(isDisabled('Next')).toBe(false);
  await click('Next');
  await waitForLine('Showing 41 to 42 of 45');
  expect(lastOf(requests).searchParams.get('offset')).toBe('40');
  expect(lastOf(requests).searchParams.get('limit')).toBe('20');
  expect(isDisabled('Next')).toBe(true);
  expect(isDisabled('Previous')).toBe(false);
  for (const request of requests) {
    expect(['0', '20', '40']).toContain(request.searchParams.get('offset'));
  }
});

test('Previous sends the offset minus 20 and is disabled again on the first page', async () => {
  const { requests } = await boot(RECORDS_ROUTE, { answer: () => PAGED });
  await waitForBodyRows();
  await click('Next');
  await waitForLine('Showing 21 to 22 of 45');
  await click('Next');
  await waitForLine('Showing 41 to 42 of 45');
  await click('Previous');
  await waitForOffset(requests, '20');
  await waitForLine('Showing 21 to 22 of 45');
  expect(isDisabled('Previous')).toBe(false);
  expect(isDisabled('Next')).toBe(false);
  await click('Previous');
  await waitForOffset(requests, '0');
  await waitForLine('Showing 1 to 2 of 45');
  expect(isDisabled('Previous')).toBe(true);
  expect(isDisabled('Next')).toBe(false);
  for (const request of requests) {
    expect(Number(request.searchParams.get('offset'))).toBeGreaterThanOrEqual(0);
  }
});

test('paging keeps sort and q', async () => {
  const { requests } = await boot(RECORDS_ROUTE, { answer: () => PAGED });
  await waitForBodyRows();
  await userEvent.click(within(headerOf('Title')).getByRole('button', { name: 'Title' }));
  await waitFor(() => expect(lastOf(requests).searchParams.get('sort')).toBe('Title'));
  await search('lamp');
  await waitFor(() => expect(lastOf(requests).searchParams.get('q')).toBe('lamp'));
  const searched = requests.length;
  await click('Next');
  await waitForLine('Showing 21 to 22 of 45');
  const query = lastOf(requests).searchParams;
  expect(query.get('offset')).toBe('20');
  expect(query.get('sort')).toBe('Title');
  expect(query.get('q')).toBe('lamp');
  expect(query.get('limit')).toBe('20');
  expect(headerOf('Title').getAttribute('aria-sort')).toBe('ascending');
  expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search' }).value).toBe('lamp');
  await click('Previous');
  await waitForLine('Showing 1 to 2 of 45');
  for (const request of requests.slice(searched - 1)) {
    expect(request.searchParams.get('sort')).toBe('Title');
    expect(request.searchParams.get('q')).toBe('lamp');
  }
});

test('an empty list shows no Showing line, keeps both buttons disabled and shows no records line', async () => {
  const { requests } = await boot(RECORDS_ROUTE, {
    answer: () => ({ ...LIST, items: [], total: 0 }),
  });
  await waitForBodyRows(1);
  expect(
    within(bodyRows()[0])
      .getAllByRole('cell')
      .map((cell) => cell.textContent),
  ).toEqual(['No items']);
  expect(screen.queryByText(/^Showing /)).toBeNull();
  expect(isDisabled('Previous')).toBe(true);
  expect(isDisabled('Next')).toBe(true);
  expect(screen.queryByText('0 records')).toBeNull();
  expect(requests).toHaveLength(1);
});

test('the buttons and the line sit below the table', async () => {
  await boot(RECORDS_ROUTE, { answer: () => PAGED });
  await waitForBodyRows();
  const table = screen.getByRole('table', { name: RECORDS_TITLE });
  const elements = [
    screen.getByRole('button', { name: 'Previous' }),
    screen.getByRole('button', { name: 'Next' }),
    screen.getByText('Showing 1 to 2 of 45'),
  ];
  for (const element of elements) {
    expect(table.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
    expect(table.contains(element)).toBe(false);
  }
});

test.each([
  { scenario: 'total 40', total: 40, isNextDisabled: true },
  { scenario: 'total 41', total: 41, isNextDisabled: false },
])(
  'the Next boundary is offset plus 20 at least total for $scenario',
  async ({ total, isNextDisabled }) => {
    await boot(RECORDS_ROUTE, { answer: () => ({ ...LIST, total }) });
    await waitForBodyRows();
    await click('Next');
    await waitForLine(`Showing 21 to 22 of ${total}`);
    expect(isDisabled('Next')).toBe(isNextDisabled);
    expect(isDisabled('Previous')).toBe(false);
  },
);

test('a full single page shows Showing 1 to 2 of 2 with both buttons disabled', async () => {
  const { requests } = await boot(RECORDS_ROUTE);
  await waitForBodyRows();
  expect(screen.getByText('Showing 1 to 2 of 2')).toBeTruthy();
  expect(isDisabled('Previous')).toBe(true);
  expect(isDisabled('Next')).toBe(true);
  expect(requests).toHaveLength(1);
});

test('a list opened at a URL with offset, sort and q requests that page, sort and search', async () => {
  const { requests } = await boot(`${RECORDS_ROUTE}?offset=20&sort=-Title&q=widget`, {
    answer: () => PAGED,
  });
  await waitForBodyRows();
  const query = requests[0].searchParams;
  expect(query.get('offset')).toBe('20');
  expect(query.get('sort')).toBe('-Title');
  expect(query.get('q')).toBe('widget');
  expect(query.get('limit')).toBe('20');
  for (const request of requests) {
    expect(request.searchParams.get('offset')).not.toBe('0');
  }
  expect(screen.getByText('Showing 21 to 22 of 45')).toBeTruthy();
  expect(headerOf('Title').getAttribute('aria-sort')).toBe('descending');
  expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search' }).value).toBe('widget');
  expect(isDisabled('Previous')).toBe(false);
});

test('Next and Previous write offset to the URL, and offset 0 is left out', async () => {
  await boot(RECORDS_ROUTE, { answer: () => PAGED });
  await waitForBodyRows();
  expect(window.location.search).toBe('');
  await click('Next');
  await waitForLine('Showing 21 to 22 of 45');
  expect(window.location.search).toBe('?offset=20');
  expect(window.location.pathname).toBe(RECORDS_ROUTE);
  await click('Previous');
  await waitForLine('Showing 1 to 2 of 45');
  expect(window.location.search).toBe('');
});

test('sorting and searching write sort and q to the URL and drop offset', async () => {
  const { requests } = await boot(`${RECORDS_ROUTE}?offset=20`, { answer: () => PAGED });
  await waitForBodyRows();
  const params = () => new URLSearchParams(window.location.search);
  await userEvent.click(within(headerOf('Title')).getByRole('button', { name: 'Title' }));
  await waitFor(() => expect(lastOf(requests).searchParams.get('sort')).toBe('Title'));
  expect(params().get('sort')).toBe('Title');
  expect(params().get('offset')).toBeNull();
  expect(params().get('q')).toBeNull();
  expect(lastOf(requests).searchParams.get('offset')).toBe('0');
  await search('lamp');
  await waitFor(() => expect(lastOf(requests).searchParams.get('q')).toBe('lamp'));
  expect(params().get('q')).toBe('lamp');
  expect(params().get('sort')).toBe('Title');
  expect(params().get('offset')).toBeNull();
  expect(lastOf(requests).searchParams.get('offset')).toBe('0');
  await userEvent.clear(screen.getByRole('searchbox', { name: 'Search' }));
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => expect(lastOf(requests).searchParams.has('q')).toBe(false));
  expect(params().get('q')).toBeNull();
  expect(params().get('sort')).toBe('Title');
  expect(lastOf(requests).searchParams.get('offset')).toBe('0');
});

test('a page change replaces the history entry instead of adding one', async () => {
  await boot(RECORDS_ROUTE, { answer: () => PAGED });
  await waitForBodyRows();
  const { length } = window.history;
  await click('Next');
  await waitFor(() => expect(window.location.search).toBe('?offset=20'));
  await userEvent.click(within(headerOf('Title')).getByRole('button', { name: 'Title' }));
  await waitFor(() => expect(window.location.search).toContain('sort=Title'));
  expect(window.history.length).toBe(length);
});

test('deleting the only row on the last page requests the page before', async () => {
  let isDeleted = false;
  const offsetsAfterDelete: string[] = [];
  const { requests } = await boot(`${RECORDS_ROUTE}?offset=20`, {
    onDelete: () => {
      isDeleted = true;
    },
    answer: (query) => {
      const offset = query.get('offset');
      if (isDeleted) {
        offsetsAfterDelete.push(String(offset));
      }
      if (offset === '0') {
        return { ...LIST, total: 20 };
      }
      return isDeleted ? { ...LIST, items: [], total: 20 } : { ...LIST, items: [FIRST], total: 21 };
    },
  });
  await waitForBodyRows(1);
  await waitForLine('Showing 21 to 21 of 21');
  const [row] = bodyRows();
  await userEvent.click(within(row).getByRole('button', { name: 'Delete' }));
  await userEvent.click(within(row).getByRole('button', { name: 'Confirm delete' }));
  await waitForLine('Showing 1 to 2 of 20');
  expect(offsetsAfterDelete).toEqual(['20', '0']);
  expect(lastOf(requests).searchParams.get('offset')).toBe('0');
  expect(window.location.search).toBe('');
  expect(screen.queryByText('No items')).toBeNull();
  expect(bodyRows()).toHaveLength(2);
  expect(isDisabled('Previous')).toBe(true);
});

test('an offset past the end of the list steps back to the last page with items', async () => {
  const { requests } = await boot(`${RECORDS_ROUTE}?offset=100`, {
    answer: (query) => (query.get('offset') === '100' ? { ...LIST, items: [], total: 45 } : PAGED),
  });
  await waitForLine('Showing 41 to 42 of 45');
  expect(requests.map((request) => request.searchParams.get('offset'))).toEqual(['100', '40']);
  expect(window.location.search).toBe('?offset=40');
  expect(isDisabled('Next')).toBe(true);
  expect(isDisabled('Previous')).toBe(false);
});

test('another resource list starts clean after a paged, sorted search', async () => {
  const { layoutRequests } = await boot(RECORDS_ROUTE, { answer: () => PAGED });
  await waitForBodyRows();
  await userEvent.click(within(headerOf('Title')).getByRole('button', { name: 'Title' }));
  await search('lamp');
  await click('Next');
  await waitForLine('Showing 21 to 22 of 45');
  const tabs = screen.getByRole('navigation', { name: 'Resources' });
  await userEvent.click(within(tabs).getByRole('link', { name: LAYOUTS_TITLE }));
  await screen.findByRole('table', { name: LAYOUTS_TITLE });
  const query = layoutRequests[0].searchParams;
  expect(query.get('offset')).toBe('0');
  expect(query.has('sort')).toBe(false);
  expect(query.has('q')).toBe(false);
  expect(screen.getByRole<HTMLInputElement>('searchbox', { name: 'Search' }).value).toBe('');
  expect(window.location.search).toBe('');
  for (const header of screen.getAllByRole('columnheader')) {
    if (header.hasAttribute('aria-sort')) {
      expect(header.getAttribute('aria-sort')).toBe('none');
    }
  }
});

test('an empty list past the first page with total 0 stays where it is', async () => {
  const { requests } = await boot(`${RECORDS_ROUTE}?offset=20`, {
    answer: () => ({ ...LIST, items: [], total: 0 }),
  });
  await waitForBodyRows(1);
  await flush();
  await flush();
  expect(requests).toHaveLength(1);
  expect(requests[0].searchParams.get('offset')).toBe('20');
  expect(
    within(bodyRows()[0])
      .getAllByRole('cell')
      .map((cell) => cell.textContent),
  ).toEqual(['No items']);
  expect(window.location.search).toBe('?offset=20');
});

test('an empty answer whose total is not past the offset stays where it is', async () => {
  const { requests } = await boot(`${RECORDS_ROUTE}?offset=20`, {
    answer: () => ({ ...LIST, items: [], total: 21 }),
  });
  await waitForBodyRows(1);
  await flush();
  await flush();
  expect(requests).toHaveLength(1);
  expect(screen.getByText('No items')).toBeTruthy();
  expect(window.location.search).toBe('?offset=20');
});

const buttonNamed = (name: string) => screen.getByRole('button', { name });

test('clicking Next to the last page leaves focus on Previous', async () => {
  await boot(RECORDS_ROUTE, { answer: () => PAGED });
  await waitForBodyRows();
  await click('Next');
  await waitForLine('Showing 21 to 22 of 45');
  await click('Next');
  await waitForLine('Showing 41 to 42 of 45');
  expect(isDisabled('Next')).toBe(true);
  await waitFor(() => expect(document.activeElement).toBe(buttonNamed('Previous')));
});

test('clicking Previous to the first page leaves focus on Next', async () => {
  await boot(`${RECORDS_ROUTE}?offset=20`, { answer: () => PAGED });
  await waitForLine('Showing 21 to 22 of 45');
  await click('Previous');
  await waitForLine('Showing 1 to 2 of 45');
  expect(isDisabled('Previous')).toBe(true);
  await waitFor(() => expect(document.activeElement).toBe(buttonNamed('Next')));
});

test('a page change that leaves the clicked button enabled keeps focus on it', async () => {
  await boot(RECORDS_ROUTE, { answer: () => PAGED });
  await waitForBodyRows();
  await click('Next');
  await waitForLine('Showing 21 to 22 of 45');
  await flush();
  expect(isDisabled('Next')).toBe(false);
  expect(document.activeElement).toBe(buttonNamed('Next'));
});
