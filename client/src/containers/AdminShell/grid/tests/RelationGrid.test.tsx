import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { ErrorEnvelope, FormField, PagedList } from '../../../../contract/types';
import { API_URL, ROOT, json, urlOf } from '../../../../esm/tests/shellHarness';
import RelationGridEntry from '../../../../fields/RelationGrid';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { answer, answerKey, defer, pathOf, stubApi } from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

const RELATIONS = 'form-schema.fields-record-relations';
const READ_ONLY = 'form-schema.fields-record-relations-readonly';
const ROWS_FIELD = getFixtureField('Rows', RELATIONS).field;
const TAGS_FIELD = getFixtureField('Tags', RELATIONS).field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const TAGS_URL = '/admin/api/admin/fields-records/1/tags';
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const ROWS_PAGE_2 = readFixture<PagedList>('paged-list.fields-rows-page-2');
const TYPES = readFixture<PagedList>('type-list.fields-rows');
const TAGS_LIST = readFixture<PagedList>('paged-list.fields-record-tags');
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

const renderGrid = (field: FormField, Component: typeof RelationGrid = RelationGrid) =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <Component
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

const actionsCell = (row: HTMLElement) => within(row).getAllByRole('cell').at(-1)!;

const caption = () => screen.getByRole('table').querySelector('caption')!;

const listCalls = (calls: ReturnType<typeof stubApi>['calls'], path: string) =>
  calls
    .filter((call) => call.method === 'GET' && call.path === path)
    .map((call) => new URL(call.url, 'http://x'));

const stubPaged = () => {
  const calls: ReturnType<typeof stubApi>['calls'] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const url = urlOf(input);
      const method = init?.method ?? 'GET';
      calls.push({
        method,
        path: pathOf(url),
        url,
        headers: new Headers(init?.headers),
        body: undefined,
      });
      if (pathOf(url).endsWith('/types')) {
        return Promise.resolve(json(200, TYPES));
      }
      const offset = new URL(url, 'http://x').searchParams.get('offset');
      return Promise.resolve(json(200, offset === '20' ? ROWS_PAGE_2 : ROWS_LIST));
    }),
  );
  return calls;
};

const location = () => ({
  pathname: window.location.pathname,
  search: window.location.search,
  length: window.history.length,
});

const rowsApi = (deleteAnswer: () => Response = noContent) =>
  stubApi({
    [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST),
    [answerKey('DELETE', `${ROWS_URL}/1`)]: deleteAnswer,
  });

const askToDelete = async (label = 'Delete', confirm = 'Confirm delete') => {
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: label }));
  const confirmButton = within(bodyRows()[0]).getByRole('button', { name: confirm });
  await userEvent.click(confirmButton);
  return confirmButton;
};

test('the caption is the relation title, and the caption can take focus', async () => {
  rowsApi();
  renderGrid(withRelation(PLAIN_ROWS, { title: 'Product rows' }));
  await waitForRows(20);
  expect(screen.getByRole('table', { name: 'Product rows' })).toBeTruthy();
  expect(screen.queryByRole('table', { name: 'Rows' })).toBeNull();
  expect(caption().textContent).toBe('Product rows');
  expect(caption().getAttribute('tabindex')).toBe('-1');
});

test('the first request lists the relation, unsorted, with plain-text rows', async () => {
  const api = rowsApi();
  const before = location();
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  const calls = listCalls(api.calls, ROWS_URL);
  expect(calls).toHaveLength(1);
  expect([...calls[0].searchParams.keys()].sort()).toEqual(['limit', 'offset']);
  expect(calls[0].searchParams.get('limit')).toBe('20');
  expect(calls[0].searchParams.get('offset')).toBe('0');
  const [first] = bodyRows();
  const cells = within(first).getAllByRole('cell').slice(0, -1);
  expect(cells.map((cell) => cell.textContent)).toEqual(['', 'Row 1', '1']);
  expect(within(first).queryByRole('link')).toBeNull();
  expect(screen.getByRole('columnheader', { name: 'Title' })).toBeTruthy();
  expect(screen.getByRole('columnheader', { name: 'Price' })).toBeTruthy();
  expect(location()).toEqual(before);
});

test('the status element is there, empty, before the list loads', async () => {
  const held = defer();
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>(() => held.pending),
  );
  renderGrid(PLAIN_ROWS);
  const status = screen.getAllByRole('status');
  expect(status).toHaveLength(1);
  expect(status[0].textContent).toBe('');
  held.release(json(200, ROWS_LIST));
  await waitForRows(20);
  const after = screen.getAllByRole('status');
  expect(after).toHaveLength(1);
  expect(after[0]).toBe(status[0]);
});

test('paging keeps its state in the component, not in the URL', async () => {
  const calls = stubPaged();
  const before = location();
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitFor(() => {
    const params = listCalls(calls, ROWS_URL).at(-1)!.searchParams;
    expect(params.get('offset')).toBe('20');
    expect(params.get('limit')).toBe('20');
    expect(params.has('sort')).toBe(false);
    expect(params.has('q')).toBe(false);
  });
  await waitForRows(5);
  expect(within(bodyRows()[0]).getAllByRole('cell')[1].textContent).toBe('Row 21');
  expect(screen.getByText('Showing 21 to 25 of 25')).toBeTruthy();
  expect(location()).toEqual(before);
});

test('search sends q from the first page, without touching the URL', async () => {
  const calls = stubPaged();
  const before = location();
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitForRows(5);
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), 'Row 2');
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
  await waitFor(() => {
    const params = listCalls(calls, ROWS_URL).at(-1)!.searchParams;
    expect(params.get('q')).toBe('Row 2');
    expect(params.get('offset')).toBe('0');
  });
  expect(location()).toEqual(before);
});

test('a has_many row offers Delete, not Unlink', async () => {
  rowsApi();
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  for (const row of bodyRows()) {
    const cell = actionsCell(row);
    const button = within(cell).getByRole('button', { name: 'Delete' });
    expect(button.getAttribute('type')).toBe('button');
    expect(within(cell).queryByRole('button', { name: 'Unlink' })).toBeNull();
    expect(within(cell).queryByRole('button', { name: 'Confirm delete' })).toBeNull();
  }
});

test('Delete asks in the row, and Cancel returns focus', async () => {
  const confirm = vi.spyOn(window, 'confirm');
  const api = rowsApi();
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Delete' }));
  const [first, second] = bodyRows();
  expect(within(first).queryByRole('button', { name: 'Delete' })).toBeNull();
  const confirmButton = within(first).getByRole('button', { name: 'Confirm delete' });
  const cancelButton = within(first).getByRole('button', { name: 'Cancel' });
  expect(confirmButton.getAttribute('type')).toBe('button');
  expect(cancelButton.getAttribute('type')).toBe('button');
  expect(document.activeElement).toBe(cancelButton);
  expect(within(second).getByRole('button', { name: 'Delete' })).toBeTruthy();
  expect(screen.getAllByRole('button', { name: 'Confirm delete' })).toHaveLength(1);
  expect(confirm).not.toHaveBeenCalled();
  expect(api.calls.filter((call) => call.method === 'DELETE')).toHaveLength(0);
  await userEvent.click(cancelButton);
  const restored = within(bodyRows()[0]);
  expect(restored.queryByRole('button', { name: 'Confirm delete' })).toBeNull();
  expect(restored.queryByRole('button', { name: 'Cancel' })).toBeNull();
  expect(document.activeElement).toBe(restored.getByRole('button', { name: 'Delete' }));
  expect(api.calls.filter((call) => call.method === 'DELETE')).toHaveLength(0);
});

test('Confirm delete sends DELETE without If-Match, then focuses the caption and announces', async () => {
  const api = rowsApi();
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await askToDelete();
  const deletes = api.calls.filter((call) => call.method === 'DELETE');
  expect(deletes).toHaveLength(1);
  expect(deletes[0].path).toBe(`${ROWS_URL}/1`);
  expect(deletes[0].headers.has('If-Match')).toBe(false);
  expect(deletes[0].body).toBeUndefined();
  await waitFor(() => {
    expect(document.activeElement).toBe(caption());
    expect(screen.getByRole('status').textContent).toBe('Deleted Row 1');
    expect(listCalls(api.calls, ROWS_URL)).toHaveLength(2);
  });
});

test('the status names a row with an empty first column by Item and its ID', async () => {
  const [firstItem, ...rest] = ROWS_LIST.items;
  stubApi({
    [answerKey('GET', ROWS_URL)]: answer({
      ...ROWS_LIST,
      items: [{ ...firstItem, Title: '', meta: { ...firstItem.meta, title: '' } }, ...rest],
    }),
    [answerKey('DELETE', `${ROWS_URL}/1`)]: noContent,
  });
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await askToDelete();
  await waitFor(() => expect(screen.getByRole('status').textContent).toBe('Deleted Item 1'));
});

test('a failed DELETE shows its message in an alert, and keeps focus and the status', async () => {
  const api = rowsApi(() => json(404, NOT_FOUND));
  renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  const confirmButton = await askToDelete();
  await waitFor(() =>
    expect(screen.getByRole('alert').textContent).toBe('The address does not exist.'),
  );
  expect(document.activeElement).toBe(confirmButton);
  expect(document.body.contains(confirmButton)).toBe(true);
  expect(screen.getByRole('status').textContent).toBe('');
  expect(bodyRows()).toHaveLength(20);
  expect(api.calls.filter((call) => call.method === 'DELETE')).toHaveLength(1);
});

test('a many_many row offers Unlink and asks Confirm unlink', async () => {
  const api = stubApi({ [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST) });
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  for (const row of bodyRows()) {
    const cell = actionsCell(row);
    expect(within(cell).getByRole('button', { name: 'Unlink' }).getAttribute('type')).toBe(
      'button',
    );
    expect(within(cell).queryByRole('button', { name: 'Delete' })).toBeNull();
  }
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Unlink' }));
  const first = within(bodyRows()[0]);
  expect(first.getByRole('button', { name: 'Confirm unlink' })).toBeTruthy();
  const cancelButton = first.getByRole('button', { name: 'Cancel' });
  expect(first.queryByRole('button', { name: 'Unlink' })).toBeNull();
  expect(document.activeElement).toBe(cancelButton);
  expect(api.calls.filter((call) => call.method === 'DELETE')).toHaveLength(0);
});

test('Confirm unlink sends DELETE and announces Unlinked with the label', async () => {
  const api = stubApi({
    [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST),
    [answerKey('DELETE', `${TAGS_URL}/1`)]: noContent,
  });
  renderGrid(TAGS_FIELD);
  await waitForRows(2);
  await askToDelete('Unlink', 'Confirm unlink');
  const deletes = api.calls.filter((call) => call.method === 'DELETE');
  expect(deletes).toHaveLength(1);
  expect(deletes[0].path).toBe(`${TAGS_URL}/1`);
  expect(deletes[0].headers.has('If-Match')).toBe(false);
  await waitFor(() => {
    expect(document.activeElement).toBe(caption());
    expect(screen.getByRole('status').textContent).toBe('Unlinked Alpha tag');
  });
});

test.each([
  { name: 'Rows', url: ROWS_URL, list: ROWS_LIST, count: 20 },
  { name: 'Tags', url: TAGS_URL, list: TAGS_LIST, count: 2 },
])(
  'the read-only $name grid lists its rows with no write action and no types request',
  async ({ name, url, list, count }) => {
    const api = stubApi({ [answerKey('GET', url)]: answer(list) });
    renderGrid(getFixtureField(name, READ_ONLY).field);
    await waitForRows(count);
    for (const row of bodyRows()) {
      const cell = actionsCell(row);
      for (const button of within(cell).queryAllByRole('button')) {
        expect(button.textContent).toBe('View');
      }
    }
    for (const label of [
      'Delete',
      'Unlink',
      'Edit',
      'Add',
      'Confirm delete',
      'Confirm unlink',
      'Move up',
      'Move down',
      'Link',
    ]) {
      expect(screen.queryByRole('button', { name: label })).toBeNull();
    }
    expect(screen.queryAllByRole('checkbox')).toHaveLength(0);
    expect(screen.queryByRole('searchbox', { name: 'Link existing' })).toBeNull();
    expect(api.calls.some((call) => call.path.endsWith('/types'))).toBe(false);
    expect(screen.getByRole('table', { name })).toBeTruthy();
  },
);

test('the field entry file renders the grid', async () => {
  rowsApi();
  renderGrid(PLAIN_ROWS, RelationGridEntry);
  await waitFor(() => expect(screen.getByRole('table', { name: 'Rows' })).toBeTruthy());
  await waitForRows(20);
});

test('the recorded relation schemas name the RelationGrid file', () => {
  const pattern =
    /\/_resources\/vendor\/silverstripe\/admin\/client\/dist\/esm\/fields\/RelationGrid\.js(\?h=0{12})?$/;
  for (const fixture of [RELATIONS, READ_ONLY]) {
    for (const name of ['Rows', 'Tags']) {
      expect(getFixtureField(name, fixture).field.componentFile).toMatch(pattern);
    }
  }
});
