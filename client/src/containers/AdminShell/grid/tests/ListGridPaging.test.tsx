import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { PagedList } from '../../../../contract/types';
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

afterEach(restoreShell);

const RECORDS_PATH = addressOf(RECORDS);
const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;
const RECORDS_TITLE = FIELDS.resources?.[0].title;
const LIST = readFixture<PagedList>('paged-list.fields-records');
const PAGED = { ...LIST, total: 45 };

type Options = {
  answer?: (query: URLSearchParams) => PagedList;
};

const boot = async (path: string, options: Options = {}) => {
  const shell = installShell(path);
  const requests: URL[] = [];
  const original = shell.fetchMock.getMockImplementation();
  shell.fetchMock.mockImplementation(async (input, init) => {
    const url = new URL(urlOf(input), 'http://x');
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
  return { shell, requests };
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
