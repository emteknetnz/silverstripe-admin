import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { ErrorEnvelope, FormField, PagedList } from '../../../../contract/types';
import { API_URL, ROOT, json } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { answer, answerKey, stubApi } from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

const RELATIONS = 'form-schema.fields-record-relations';
const ROWS_FIELD = getFixtureField('Rows', RELATIONS).field;
const TAGS_FIELD = getFixtureField('Tags', RELATIONS).field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const TAGS_URL = '/admin/api/admin/fields-records/1/tags';
const TAG_SEARCH_PATH = '/admin/api/admin/fields-tags';
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const TAGS_LIST = readFixture<PagedList>('paged-list.fields-record-tags');
const TAGS_SEARCH = readFixture<PagedList>('paged-list.fields-tags-search');
const NOT_FOUND = readFixture<ErrorEnvelope>('error.fields-row-delete-not-found');

const noContent = () => new Response(null, { status: 204 });

/** A copy of a recorded field whose relation has these keys changed */
const withRelation = (field: FormField, changes: Record<string, unknown>): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return { ...field, data: { ...field.data, relation: { ...relation, ...changes } } };
};

const PLAIN_ROWS = withRelation(ROWS_FIELD, { editable: [] });

beforeEach(() => {
  window.history.replaceState(null, '', '/admin/elsewhere?keep=1');
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const renderGrid = (field: FormField) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <RelationGrid
        {...field}
        value={undefined}
        onChange={vi.fn()}
        onBlur={vi.fn()}
        message={null}
        readOnly={field.readOnly}
        describedBy={undefined}
      />
    </QueryClientProvider>,
  );

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForRows = (count: number) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const tagsApi = (linkAnswer: () => Response = noContent) =>
  stubApi({
    [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST),
    [answerKey('GET', TAG_SEARCH_PATH)]: answer(TAGS_SEARCH),
    [answerKey('PUT', `${TAGS_URL}/1`)]: linkAnswer,
  });

const search = async (text: string) => {
  await userEvent.type(screen.getByRole('searchbox', { name: 'Link existing' }), text);
  await userEvent.click(screen.getByRole('button', { name: 'Find' }));
};

const tagListReads = (calls: ReturnType<typeof stubApi>['calls']) =>
  calls.filter((call) => call.method === 'GET' && call.path === TAGS_URL);

test('the link form shows only when canLink is true', async () => {
  stubApi({ [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST) });
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  const box = screen.getByRole('searchbox', { name: 'Link existing' });
  expect(box.getAttribute('type')).toBe('search');
  const find = screen.getByRole('button', { name: 'Find' });
  expect(find.getAttribute('type')).toBe('submit');
  expect(find.closest('form')).toBe(box.closest('form'));
  expect(box.closest('form')).not.toBeNull();
  expect(screen.getByRole('searchbox', { name: 'Search' })).not.toBe(box);
});

test.each([
  {
    name: 'a many_many relation with canLink false',
    field: withRelation(TAGS_FIELD, { canLink: false }),
    url: TAGS_URL,
    list: TAGS_LIST,
    count: 2,
  },
  { name: 'a has_many relation', field: PLAIN_ROWS, url: ROWS_URL, list: ROWS_LIST, count: 20 },
])('$name has no link form', async ({ field, url, list, count }) => {
  stubApi({ [answerKey('GET', url)]: answer(list) });
  renderGrid(field);
  await waitForRows(count);
  expect(screen.queryByRole('searchbox', { name: 'Link existing' })).toBeNull();
  expect(screen.queryByRole('button', { name: 'Find' })).toBeNull();
});

test('Find sends the search to the child resource and lists each match with a Link button', async () => {
  const api = tagsApi();
  const before = window.location.pathname + window.location.search;
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  await search('Gamma');
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Link' })).toHaveLength(1));
  const searches = api.calls.filter(
    (call) => call.method === 'GET' && call.path === TAG_SEARCH_PATH,
  );
  expect(searches).toHaveLength(1);
  expect(new URL(searches[0].url, 'http://x').searchParams.get('q')).toBe('Gamma');
  for (const call of tagListReads(api.calls)) {
    expect(new URL(call.url, 'http://x').searchParams.has('q')).toBe(false);
  }
  const link = screen.getByRole('button', { name: 'Link' });
  expect(link.getAttribute('type')).toBe('button');
  expect(link.closest('li')?.textContent).toContain('Gamma tag');
  expect(window.location.pathname + window.location.search).toBe(before);
});

test('an empty search text sends nothing', async () => {
  const api = tagsApi();
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  await userEvent.click(screen.getByRole('button', { name: 'Find' }));
  await waitFor(() => expect(screen.getByRole('button', { name: 'Find' })).toBeTruthy());
  expect(api.calls.filter((call) => call.path === TAG_SEARCH_PATH)).toHaveLength(0);
  expect(screen.queryByRole('button', { name: 'Link' })).toBeNull();
});

test('Link sends PUT for the match without If-Match and reads the list again', async () => {
  const api = tagsApi();
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  await search('Gamma');
  await userEvent.click(await screen.findByRole('button', { name: 'Link' }));
  await waitFor(() => expect(tagListReads(api.calls)).toHaveLength(2));
  const puts = api.calls.filter((call) => call.method === 'PUT');
  expect(puts).toHaveLength(1);
  expect(puts[0].path).toBe(`${TAGS_URL}/1`);
  expect(puts[0].headers.has('If-Match')).toBe(false);
  expect(
    api.calls.filter((call) => ['DELETE', 'POST', 'PATCH'].includes(call.method)),
  ).toHaveLength(0);
});

test('a failed link shows its error in an alert', async () => {
  tagsApi(() => json(404, NOT_FOUND));
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  await search('Gamma');
  await userEvent.click(await screen.findByRole('button', { name: 'Link' }));
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toContain('The address does not exist.'),
  );
  expect(screen.getByRole('status').textContent).toBe('');
});
