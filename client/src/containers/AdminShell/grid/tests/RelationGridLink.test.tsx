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

const tagItem = (id: number, title: string, metaTitle?: string): PagedList['items'][number] => {
  const { meta, ...item } = TAGS_SEARCH.items[0];
  const baseMeta = { ...meta };
  delete baseMeta.title;
  return {
    ...item,
    ID: id,
    Title: title,
    meta: metaTitle === undefined ? baseMeta : { ...baseMeta, title: metaTitle },
  };
};

const tagPage = (...items: PagedList['items']): PagedList => ({
  ...TAGS_SEARCH,
  items,
  total: items.length,
});

const tagsApi = (linkAnswer: () => Response = noContent) =>
  stubApi({
    [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST),
    [answerKey('GET', TAG_SEARCH_PATH)]: answer(tagPage(tagItem(3, 'Gamma tag', 'Gamma tag'))),
    [answerKey('PUT', `${TAGS_URL}/3`)]: linkAnswer,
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
  expect(puts[0].path).toBe(`${TAGS_URL}/3`);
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
  expect(document.activeElement).not.toBe(screen.getByRole('table').querySelector('caption'));
});

const matchLabels = () =>
  screen
    .getAllByRole('button', { name: 'Link' })
    .map((button) => button.closest('li')?.textContent);

test('Link existing names two matches that share a first column by their meta.title', async () => {
  stubApi({
    [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST),
    [answerKey('GET', TAG_SEARCH_PATH)]: answer(
      tagPage(tagItem(3, 'Jig', 'Editor, Jig'), tagItem(4, 'Jig', 'Viewer, Jig')),
    ),
  });
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  await search('Jig');
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Link' })).toHaveLength(2));
  const labels = matchLabels();
  expect(labels[0]).toContain('Editor, Jig');
  expect(labels[1]).toContain('Viewer, Jig');
  for (const label of labels) {
    expect(label?.replace('Link', '').trim()).not.toBe('Jig');
  }
});

test('the checkboxes and the unlink status name a row by its meta.title', async () => {
  const api = stubApi({
    [answerKey('GET', TAGS_URL)]: answer(
      tagPage(tagItem(1, 'Jig', 'Editor, Jig'), tagItem(2, 'Jig', 'Viewer, Jig')),
    ),
    [answerKey('DELETE', `${TAGS_URL}/1`)]: noContent,
  });
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  expect(screen.getByRole('checkbox', { name: 'Editor, Jig' })).toBeTruthy();
  expect(screen.getByRole('checkbox', { name: 'Viewer, Jig' })).toBeTruthy();
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Unlink' }));
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Confirm unlink' }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Unlinked Editor, Jig'));
  expect(api.calls.filter((call) => call.method === 'DELETE')).toHaveLength(1);
});

test('an empty or missing meta.title falls back to the first column, then to Item and the ID', async () => {
  stubApi({
    [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST),
    [answerKey('GET', TAG_SEARCH_PATH)]: answer(
      tagPage(tagItem(3, 'Gamma tag', ''), tagItem(4, 'Delta tag'), tagItem(5, '', '')),
    ),
  });
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  await search('tag');
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Link' })).toHaveLength(3));
  const labels = matchLabels();
  expect(labels[0]).toContain('Gamma tag');
  expect(labels[1]).toContain('Delta tag');
  expect(labels[2]).toContain('Item 5');
});

test('Link existing leaves out the matches that are rows of the grid', async () => {
  const api = stubApi({
    [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST),
    [answerKey('GET', TAG_SEARCH_PATH)]: answer(
      tagPage(
        tagItem(1, 'Alpha tag', 'Alpha tag'),
        tagItem(3, 'Gamma tag', 'Gamma tag'),
        tagItem(2, 'Beta tag', 'Beta tag'),
      ),
    ),
  });
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  await search('tag');
  await waitFor(() => expect(screen.getAllByRole('button', { name: 'Link' })).toHaveLength(1));
  expect(screen.getByRole('button', { name: 'Link' }).closest('li')?.textContent).toContain(
    'Gamma tag',
  );
  for (const item of screen.getAllByRole('listitem')) {
    expect(item.textContent).not.toContain('Alpha tag');
    expect(item.textContent).not.toContain('Beta tag');
  }
  const searches = api.callsTo('GET', TAG_SEARCH_PATH);
  expect(searches).toHaveLength(1);
  expect([...new URL(searches[0].url, 'http://x').searchParams.keys()]).toEqual(['q']);
  expect(new URL(searches[0].url, 'http://x').searchParams.get('q')).toBe('tag');
});

test('after a link, focus is on the caption and the status says Linked with the label', async () => {
  const api = stubApi({
    [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST),
    [answerKey('GET', TAG_SEARCH_PATH)]: answer(tagPage(tagItem(3, 'Gamma', 'Gamma tag'))),
    [answerKey('PUT', `${TAGS_URL}/3`)]: noContent,
  });
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  await search('Gamma');
  await userEvent.click(await screen.findByRole('button', { name: 'Link' }));
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Linked Gamma tag'));
  expect(document.activeElement).toBe(screen.getByRole('table').querySelector('caption'));
  expect(api.callsTo('PUT', `${TAGS_URL}/3`)).toHaveLength(1);
  expect(api.calls.filter((call) => call.method === 'PUT')).toHaveLength(1);
});

test.each(['Search', 'Link existing'])(
  'the %s box shows a placeholder of its name',
  async (name) => {
    stubApi({ [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST) });
    renderGrid(TAGS_FIELD);
    await waitForRows(2);
    expect(screen.getByRole('searchbox', { name }).getAttribute('placeholder')).toBe(name);
  },
);
