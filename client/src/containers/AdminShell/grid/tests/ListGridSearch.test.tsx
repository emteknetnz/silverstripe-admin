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

type ErrorReply = { status: number; body: unknown };

type ErrorBody = { status: string; errors: Record<string, unknown>[] };

const RECORDS_PATH = addressOf(RECORDS);
const RECORDS_ROUTE = `${FIELDS.url}${RECORDS}/`;
const RECORDS_TITLE = FIELDS.resources?.[0].title;
const LIST = readFixture<PagedList>('paged-list.fields-records');
const [FIRST, SECOND] = LIST.items;
const VALIDATION = readFixture<ErrorBody>('error.validation');
const INVALID_SORT_ERROR = {
  ...VALIDATION.errors[0],
  field: undefined,
  code: 'invalid_sort',
  value: 'The sort must name database fields.',
};
const INVALID_SORT = { ...VALIDATION, errors: [INVALID_SORT_ERROR] };
const TWO_ERRORS = {
  ...VALIDATION,
  errors: [
    INVALID_SORT_ERROR,
    { ...INVALID_SORT_ERROR, code: 'invalid_paging', value: 'The paging is not valid.' },
  ],
};

type Options = {
  answer?: (query: URLSearchParams) => PagedList | ErrorReply;
};

const isErrorReply = (reply: PagedList | ErrorReply): reply is ErrorReply => 'status' in reply;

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
    if (isErrorReply(reply)) {
      return json(reply.status, reply.body);
    }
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

const clickTitleHeader = () =>
  userEvent.click(within(headerOf('Title')).getByRole('button', { name: 'Title' }));

const search = async (text: string) => {
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), text);
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
};

const alertText = (main: HTMLElement) =>
  within(main)
    .getAllByRole('alert')
    .map((alert) => alert.textContent)
    .join(' ');

const searchedAnswer = (fallback: PagedList) => (query: URLSearchParams) =>
  query.get('q') === 'second' ? { ...LIST, items: [SECOND], total: 1 } : fallback;

test('the search form sits above the table with a Search searchbox and a Search submit button', async () => {
  await boot(RECORDS_ROUTE);
  await waitForBodyRows();
  expect(screen.getAllByRole('searchbox')).toHaveLength(1);
  const searchbox = screen.getByRole('searchbox', { name: 'Search' });
  const button = screen.getByRole('button', { name: 'Search' });
  expect(searchbox.getAttribute('type')).toBe('search');
  expect(button.getAttribute('type')).toBe('submit');
  const form = searchbox.closest('form');
  expect(form).not.toBeNull();
  expect(button.closest('form')).toBe(form);
  const table = screen.getByRole('table', { name: RECORDS_TITLE });
  expect(form!.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
});

test('a search after paging sends q with offset 0 and shows the searched rows', async () => {
  const { requests } = await boot(RECORDS_ROUTE, {
    answer: searchedAnswer({ ...LIST, total: 45 }),
  });
  await waitForBodyRows();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(lastOf(requests).searchParams.get('offset')).toBe('20'));
  await search('second');
  await waitFor(() => expect(lastOf(requests).searchParams.get('q')).toBe('second'));
  const query = lastOf(requests).searchParams;
  expect(query.get('offset')).toBe('0');
  expect(query.get('limit')).toBe('20');
  expect(query.has('sort')).toBe(false);
  await waitForBodyRows(1);
  const link = within(bodyRows()[0]).getByRole('link', { name: String(SECOND.Title) });
  expect(link.getAttribute('href')).toBe(`${RECORDS_ROUTE}${SECOND.ID}`);
  expect(screen.queryByRole('link', { name: String(FIRST.Title) })).toBeNull();
});

test('an empty search sends no q', async () => {
  const { requests } = await boot(RECORDS_ROUTE, { answer: searchedAnswer(LIST) });
  await waitForBodyRows();
  await search('second');
  await waitForBodyRows(1);
  await userEvent.clear(screen.getByRole('searchbox', { name: 'Search' }));
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitForBodyRows(2);
  const query = lastOf(requests).searchParams;
  expect(query.has('q')).toBe(false);
  expect(query.get('offset')).toBe('0');
  expect(query.get('limit')).toBe('20');
  expect(screen.getByRole('link', { name: String(FIRST.Title) })).toBeTruthy();
  expect(screen.getByRole('link', { name: String(SECOND.Title) })).toBeTruthy();
  expect(
    requests.every((url) => !url.searchParams.has('q') || url.searchParams.get('q') === 'second'),
  ).toBe(true);
});

test('a search keeps the sorted column', async () => {
  const { requests } = await boot(RECORDS_ROUTE);
  await waitForBodyRows();
  await clickTitleHeader();
  await waitFor(() => expect(lastOf(requests).searchParams.get('sort')).toBe('Title'));
  await search('lamp');
  await waitFor(() => expect(lastOf(requests).searchParams.get('q')).toBe('lamp'));
  const query = lastOf(requests).searchParams;
  expect(query.get('sort')).toBe('Title');
  expect(query.get('offset')).toBe('0');
  expect(headerOf('Title').getAttribute('aria-sort')).toBe('ascending');
});

test('sorting after paging sends offset 0', async () => {
  const { requests } = await boot(RECORDS_ROUTE, { answer: () => ({ ...LIST, total: 45 }) });
  await waitForBodyRows();
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => expect(lastOf(requests).searchParams.get('offset')).toBe('20'));
  await clickTitleHeader();
  await waitFor(() => expect(lastOf(requests).searchParams.get('sort')).toBe('Title'));
  const query = lastOf(requests).searchParams;
  expect(query.get('offset')).toBe('0');
  expect(query.get('limit')).toBe('20');
  expect(query.has('q')).toBe(false);
});

test('a 400 invalid_sort answer shows its message in an alert and no rows', async () => {
  const { requests } = await boot(RECORDS_ROUTE, {
    answer: (query) => (query.get('sort') === 'Title' ? { status: 400, body: INVALID_SORT } : LIST),
  });
  await waitForBodyRows();
  await clickTitleHeader();
  const main = screen.getByRole('main');
  await within(main).findByRole('alert');
  expect(alertText(main)).toContain('The sort must name database fields.');
  expect(bodyRows()).toHaveLength(0);
  expect(screen.queryByRole('link', { name: String(FIRST.Title) })).toBeNull();
  expect(screen.queryByRole('link', { name: String(SECOND.Title) })).toBeNull();
  expect(requests.filter((url) => url.searchParams.get('sort') === 'Title')).toHaveLength(1);
});

test('a failed list request shows the message of every error', async () => {
  await boot(RECORDS_ROUTE, { answer: () => ({ status: 400, body: TWO_ERRORS }) });
  const main = await screen.findByRole('main');
  await within(main).findByRole('alert');
  const text = alertText(main);
  expect(text).toContain('The sort must name database fields.');
  expect(text).toContain('The paging is not valid.');
  expect(bodyRows()).toHaveLength(0);
});
