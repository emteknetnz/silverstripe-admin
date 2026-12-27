import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { ErrorEnvelope, FormField, PagedList } from '../../../../contract/types';
import { API_URL, ROOT, json, urlOf } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { answer, answerKey, pathOf, stubApi } from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

const RELATIONS = 'form-schema.fields-record-relations';
const ROWS_FIELD = getFixtureField('Rows', RELATIONS).field;
const TAGS_FIELD = getFixtureField('Tags', RELATIONS).field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const TAGS_URL = '/admin/api/admin/fields-records/1/tags';
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const ROWS_PAGE_2 = readFixture<PagedList>('paged-list.fields-rows-page-2');
const TAGS_LIST = readFixture<PagedList>('paged-list.fields-record-tags');
const TYPES = readFixture<PagedList>('type-list.fields-rows');
const BATCH = readFixture<PagedList>('relation-batch-result.fields-rows-batch');
const NOT_FOUND = readFixture<ErrorEnvelope>('error.fields-row-delete-not-found');

/** A copy of a recorded field whose relation has these keys changed */
const withRelation = (field: FormField, changes: Record<string, unknown>): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return { ...field, data: { ...field.data, relation: { ...relation, ...changes } } };
};

const PLAIN_ROWS = withRelation(ROWS_FIELD, { editable: [] });

/** The rows list with the items at two indexes swapped */
const swapped = (first: number, second: number): PagedList => {
  const items = [...ROWS_LIST.items];
  [items[first], items[second]] = [items[second], items[first]];
  return { ...ROWS_LIST, items };
};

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

const titleOf = (index: number) => within(bodyRows()[index]).getAllByRole('cell')[1].textContent;

const moveButton = (index: number, name: 'Move up' | 'Move down') =>
  within(bodyRows()[index]).getByRole('button', { name });

type Call = { method: string; path: string; url: string; headers: Headers; body: unknown };

/** Answers the list by offset and by whether a PATCH was made, and records every call */
const stubMoves = (
  lists: { before: (offset: string | null) => PagedList; after?: PagedList },
  patchAnswer: () => Response = () => json(200, BATCH),
) => {
  const calls: Call[] = [];
  let hasPatched = false;
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const url = urlOf(input);
      const method = init?.method ?? 'GET';
      const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined;
      calls.push({ method, path: pathOf(url), url, headers: new Headers(init?.headers), body });
      if (pathOf(url).endsWith('/types')) {
        return Promise.resolve(json(200, TYPES));
      }
      if (method === 'PATCH') {
        hasPatched = true;
        return Promise.resolve(patchAnswer());
      }
      if (hasPatched && lists.after) {
        return Promise.resolve(json(200, lists.after));
      }
      return Promise.resolve(
        json(200, lists.before(new URL(url, 'http://x').searchParams.get('offset'))),
      );
    }),
  );
  return calls;
};

const byOffset = (offset: string | null) => (offset === '20' ? ROWS_PAGE_2 : ROWS_LIST);

const patches = (calls: Call[]) => calls.filter((call) => call.method === 'PATCH');

const listReads = (calls: Call[]) =>
  calls.filter((call) => call.method === 'GET' && call.path === ROWS_URL);

const goToPageTwo = async () => {
  await waitForRows(20);
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitForRows(5);
};

test('every row of a sorted relation has Move up and Move down, disabled at the page edges', async () => {
  const api = stubApi({ [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST) });
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  bodyRows().forEach((row, index) => {
    const up = within(row).getAllByRole('button', { name: 'Move up' });
    const down = within(row).getAllByRole('button', { name: 'Move down' });
    expect(up).toHaveLength(1);
    expect(down).toHaveLength(1);
    expect(up[0].getAttribute('type')).toBe('button');
    expect(down[0].getAttribute('type')).toBe('button');
    expect(up[0]).toHaveProperty('disabled', index === 0);
    expect(down[0]).toHaveProperty('disabled', index === 19);
  });
  expect(api.calls.filter((call) => call.method === 'PATCH')).toHaveLength(0);
});

test('on page 2 the edges are the first and last row of that page', async () => {
  stubMoves({ before: byOffset });
  renderGrid(PLAIN_ROWS);
  await goToPageTwo();
  expect(moveButton(0, 'Move up')).toHaveProperty('disabled', true);
  expect(moveButton(0, 'Move down')).toHaveProperty('disabled', false);
  expect(moveButton(4, 'Move down')).toHaveProperty('disabled', true);
  expect(moveButton(4, 'Move up')).toHaveProperty('disabled', false);
  for (const index of [1, 2, 3]) {
    expect(moveButton(index, 'Move up')).toHaveProperty('disabled', false);
    expect(moveButton(index, 'Move down')).toHaveProperty('disabled', false);
  }
  expect(titleOf(0)).toBe('Row 21');
  expect(titleOf(4)).toBe('Row 25');
});

test.each([
  {
    name: 'a relation recorded with no sort',
    field: TAGS_FIELD,
    url: TAGS_URL,
    list: TAGS_LIST,
    count: 2,
    action: 'Unlink',
  },
  {
    name: 'a has_many relation whose sort is cleared',
    field: withRelation(PLAIN_ROWS, { sort: null }),
    url: ROWS_URL,
    list: ROWS_LIST,
    count: 20,
    action: 'Delete',
  },
])('$name shows no move buttons', async ({ field, url, list, count, action }) => {
  stubApi({ [answerKey('GET', url)]: answer(list) });
  renderGrid(field);
  await waitForRows(count);
  expect(screen.queryAllByRole('button', { name: 'Move up' })).toHaveLength(0);
  expect(screen.queryAllByRole('button', { name: 'Move down' })).toHaveLength(0);
  expect(screen.getAllByRole('button', { name: action })).toHaveLength(count);
});

test('sorting a column hides the move buttons', async () => {
  const api = stubApi({ [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST) });
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  expect(screen.getAllByRole('button', { name: 'Move up' })).toHaveLength(20);
  await userEvent.click(
    within(screen.getByRole('columnheader', { name: 'Title' })).getByRole('button'),
  );
  await waitFor(() => {
    const sorted = api.calls.filter(
      (call) =>
        call.method === 'GET' &&
        call.path === ROWS_URL &&
        new URL(call.url, 'http://x').searchParams.get('sort') === 'Title',
    );
    expect(sorted.length).toBeGreaterThan(0);
  });
  await waitForRows(20);
  expect(screen.queryAllByRole('button', { name: 'Move up' })).toHaveLength(0);
  expect(screen.queryAllByRole('button', { name: 'Move down' })).toHaveLength(0);
});

test('an active search hides the move buttons', async () => {
  const api = stubApi({ [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST) });
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  expect(screen.getAllByRole('button', { name: 'Move up' })).toHaveLength(20);
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'Row');
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => {
    const searched = api.calls.filter(
      (call) =>
        call.method === 'GET' &&
        call.path === ROWS_URL &&
        new URL(call.url, 'http://x').searchParams.get('q') === 'Row',
    );
    expect(searched.length).toBeGreaterThan(0);
  });
  await waitForRows(20);
  expect(screen.queryAllByRole('button', { name: 'Move up' })).toHaveLength(0);
  expect(screen.queryAllByRole('button', { name: 'Move down' })).toHaveLength(0);
});

test('Move down on the first row patches the two swapped rows, without If-Match', async () => {
  const calls = stubMoves({ before: byOffset });
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(moveButton(0, 'Move down'));
  await waitFor(() => expect(patches(calls)).toHaveLength(1));
  const [patch] = patches(calls);
  expect(patch.path).toBe(ROWS_URL);
  expect(patch.body).toEqual({
    items: [
      { ID: 1, Sort: 2 },
      { ID: 2, Sort: 1 },
    ],
  });
  expect(patch.headers.has('If-Match')).toBe(false);
  await waitFor(() => expect(listReads(calls)).toHaveLength(2));
  expect(calls.filter((call) => !['GET', 'PATCH'].includes(call.method))).toHaveLength(0);
});

test('Move up uses the positions of the moved row and the row above it', async () => {
  const calls = stubMoves({ before: byOffset });
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(moveButton(2, 'Move up'));
  await waitFor(() => expect(patches(calls)).toHaveLength(1));
  expect(patches(calls)[0].body).toEqual({
    items: [
      { ID: 3, Sort: 2 },
      { ID: 2, Sort: 3 },
    ],
  });
});

test('the position counts the page offset', async () => {
  const calls = stubMoves({ before: byOffset });
  renderGrid(PLAIN_ROWS);
  await goToPageTwo();
  await userEvent.click(moveButton(0, 'Move down'));
  await waitFor(() => expect(patches(calls)).toHaveLength(1));
  expect(patches(calls)[0].path).toBe(ROWS_URL);
  expect(patches(calls)[0].body).toEqual({
    items: [
      { ID: 1, Sort: 22 },
      { ID: 2, Sort: 21 },
    ],
  });
});

test("the position key is the relation's sort column", async () => {
  const calls = stubMoves({ before: byOffset });
  renderGrid(withRelation(PLAIN_ROWS, { sort: 'Position' }));
  await waitForRows(20);
  await userEvent.click(moveButton(0, 'Move down'));
  await waitFor(() => expect(patches(calls)).toHaveLength(1));
  expect(patches(calls)[0].body).toEqual({
    items: [
      { ID: 1, Position: 2 },
      { ID: 2, Position: 1 },
    ],
  });
});

test('focus stays on the button that moved the row, in the new place of the row', async () => {
  stubMoves({ before: byOffset, after: swapped(0, 1) });
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(moveButton(0, 'Move down'));
  await waitFor(() => {
    expect(titleOf(1)).toBe('Row 1');
    const button = moveButton(1, 'Move down');
    expect(document.activeElement).toBe(button);
    expect(button).toHaveProperty('disabled', false);
  });
});

test.each([
  {
    name: 'Move up to the first row',
    from: 1,
    clicked: 'Move up' as const,
    to: 0,
    title: 'Row 2',
    disabled: 'Move up' as const,
    focused: 'Move down' as const,
  },
  {
    name: 'Move down to the last row',
    from: 18,
    clicked: 'Move down' as const,
    to: 19,
    title: 'Row 19',
    disabled: 'Move down' as const,
    focused: 'Move up' as const,
  },
])(
  'focus goes to the other move button after $name',
  async ({ from, clicked, to, title, disabled, focused }) => {
    stubMoves({ before: byOffset, after: swapped(Math.min(from, to), Math.max(from, to)) });
    renderGrid(PLAIN_ROWS);
    await waitForRows(20);
    await userEvent.click(moveButton(from, clicked));
    await waitFor(() => {
      expect(titleOf(to)).toBe(title);
      expect(moveButton(to, disabled)).toHaveProperty('disabled', true);
      expect(document.activeElement).toBe(moveButton(to, focused));
    });
  },
);

test('a failed move shows its error in an alert and keeps focus', async () => {
  stubMoves({ before: byOffset }, () => json(404, NOT_FOUND));
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  const clicked = moveButton(0, 'Move down');
  await userEvent.click(clicked);
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toContain('The address does not exist.'),
  );
  expect(document.activeElement).toBe(clicked);
  expect(document.body.contains(clicked)).toBe(true);
  expect(screen.getByRole('status').textContent).toBe('');
  expect(titleOf(0)).toBe('Row 1');
});
