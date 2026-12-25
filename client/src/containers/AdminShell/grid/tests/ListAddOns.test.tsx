/* eslint-disable react/jsx-no-literals -- test text, not a user-facing string */
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { callApi } from '../../../../esm/library';
import {
  API_URL,
  ROOT,
  flush,
  resetShellDom,
  restoreShell,
  urlOf,
} from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { answer, answerKey, pathOf, seedExtension, stubApi } from '../../tests/recordHarness';
import {
  FIRST,
  RECORDS_PATH,
  ROWS_LIST,
  ROWS_URL,
  SECOND,
  bodyRows,
  bootList,
  headerCells,
  importCallApi,
  lastOf,
  renderGrid,
  waitForBodyRows,
  withRelation,
} from './tablePointHarness';

const ROWS_FIELD = getFixtureField('Rows', 'form-schema.fields-record-relations').field;
const STUB_URL = '/_resources/app/client/dist/relation-add-on-probe.js';
// The module cache outlives a test, so each test seeds its own URL
let stubCount = 0;

beforeEach(() => {
  resetShellDom();
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
});

afterEach(() => {
  cleanup();
  restoreShell();
});

type Item = { name: string; label?: string; content?: ReactNode; onClick?: () => unknown };
type Context = {
  list: string;
  query: { q: string; sort: string };
  refresh: () => Promise<unknown>;
};
type BulkContext = Context & { selection: { ID: number }[] };

const searchFor = async (text: string) => {
  await userEvent.type(screen.getByRole('searchbox', { name: 'Search' }), text);
  await userEvent.click(screen.getByRole('button', { name: 'Search' }));
};

const sortByTitle = () => {
  const header = headerCells().find((cell) => cell.textContent === 'Title')!;
  return userEvent.click(within(header).getByRole('button', { name: 'Title' }));
};

const isChecked = (name: string) =>
  screen.getByRole<HTMLInputElement>('checkbox', { name }).checked;

/** Renders the Rows relation with one stub extension and records the fetch calls and their inits */
const renderRows = async (
  extension: Record<string, unknown>,
  replies: Record<string, [number, unknown]>,
  // The rows to wait for: the page, and any row an extension adds after it
  rowCount = 20,
) => {
  const stubUrl = STUB_URL.replace('.js', `-${(stubCount += 1)}.js`);
  await seedExtension(stubUrl, extension);
  const api = stubApi({
    [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST),
    ...Object.fromEntries(
      Object.entries(replies).map(([key, [status, body]]) => [key, answer(body, status)]),
    ),
  });
  const stubbed = globalThis.fetch;
  const inits: { path: string; init: RequestInit | undefined }[] = [];
  vi.stubGlobal('fetch', (input: RequestInfo | URL, init?: RequestInit) => {
    inits.push({ path: pathOf(urlOf(input)), init });
    return stubbed(input, init);
  });
  renderGrid(withRelation(withRelation(ROWS_FIELD, { editable: [] }), { extensions: [stubUrl] }));
  await waitForBodyRows(rowCount);
  const gets = () => api.callsTo('GET', ROWS_URL).length;
  return { api, inits, gets };
};

test('a bulk action stub posts to the list path with the operation, then the list refetches and the selection clears', async () => {
  const callApiCopy = await importCallApi();
  const { gets, calls } = await bootList(
    {
      updateBulkActions: (actions: Item[], _list: unknown, context: BulkContext) => [
        ...actions,
        {
          name: 'archive',
          label: 'Archive selected',
          onClick: () =>
            callApiCopy('POST', `${context.list}:archive`, {
              body: { ids: context.selection.map((row) => row.ID) },
            }),
        },
      ],
    },
    { replies: { [`POST ${RECORDS_PATH}:archive`]: () => answer({ status: 'success' })() } },
  );
  await waitForBodyRows();
  await userEvent.click(screen.getByRole('checkbox', { name: 'First record' }));
  await userEvent.click(screen.getByRole('checkbox', { name: 'Second record' }));
  await flush();
  const before = gets.length;
  await userEvent.click(await screen.findByRole('button', { name: 'Archive selected' }));
  await waitFor(() => expect(gets).toHaveLength(before + 1));
  await flush();
  expect(gets).toHaveLength(before + 1);
  const posts = calls.filter((call) => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0].path).toBe(`${RECORDS_PATH}:archive`);
  expect(posts[0].body).toEqual({ ids: [FIRST.ID, SECOND.ID] });
  expect([isChecked('First record'), isChecked('Second record')]).toEqual([false, false]);
  expect(isChecked('Select all on this page')).toBe(false);
});

test('a bulk upload stub uploads the file as multipart, then posts the file ID to the list', async () => {
  const { inits, gets, api } = await renderRows(
    {
      updateListToolbar: (items: Item[], _list: unknown, context: Context) => [
        ...items,
        {
          name: 'upload',
          label: 'Upload files',
          onClick: async () => {
            const form = new FormData();
            form.append('file', new File(['one'], 'one.txt', { type: 'text/plain' }));
            const uploaded = await callApi<{ ID: number }>('POST', `${API_URL}/assets/files`, {
              body: form,
            });
            await callApi('POST', context.list, { body: { FileID: uploaded?.ID } });
          },
        },
      ],
    },
    {
      [answerKey('POST', `${API_URL}/assets/files`)]: [201, { ID: 77 }],
      [answerKey('POST', ROWS_URL)]: [201, { ID: 99 }],
    },
  );
  await flush();
  const before = gets();
  await userEvent.click(await screen.findByRole('button', { name: 'Upload files' }));
  await waitFor(() => expect(gets()).toBe(before + 1));
  await flush();
  expect(gets()).toBe(before + 1);
  const posts = inits.filter((entry) => entry.init?.method === 'POST');
  expect(posts.map((entry) => entry.path)).toEqual([`${API_URL}/assets/files`, ROWS_URL]);
  const upload = posts[0].init!;
  if (!(upload.body instanceof FormData)) {
    throw new Error('The upload body is not FormData');
  }
  const file = upload.body.get('file');
  if (!(file instanceof File)) {
    throw new Error('The upload has no file');
  }
  expect(file.name).toBe('one.txt');
  expect(new Headers(upload.headers).has('Content-Type')).toBe(false);
  const link = posts[1].init!;
  expect(new Headers(link.headers).get('Content-Type')).toBe('application/json');
  expect(JSON.parse(typeof link.body === 'string' ? link.body : '')).toEqual({ FileID: 77 });
  expect(api.callsTo('POST', ROWS_URL)).toHaveLength(1);
});

test('a queued export stub replaces the export item and its request carries the search and the sort', async () => {
  const callApiCopy = await importCallApi();
  const { gets, calls } = await bootList(
    {
      updateListToolbar: (items: Item[], _list: unknown, context: Context) =>
        items.map((item) =>
          item.name === 'export'
            ? {
                name: 'export',
                label: 'Queue export',
                onClick: () =>
                  callApiCopy('POST', `${context.list}:queued-export`, {
                    body: { q: context.query.q, sort: context.query.sort },
                  }),
              }
            : item,
        ),
    },
    { replies: { [`POST ${RECORDS_PATH}:queued-export`]: () => answer({ status: 'queued' })() } },
  );
  await waitForBodyRows();
  await searchFor('First');
  await sortByTitle();
  await waitFor(() => {
    expect(lastOf(gets).searchParams.get('q')).toBe('First');
    expect(lastOf(gets).searchParams.get('sort')).toBe('Title');
  });
  await userEvent.click(await screen.findByRole('button', { name: 'Queue export' }));
  expect(screen.getByRole('button', { name: 'Print' })).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Export to CSV' })).toBeNull();
  await waitFor(() => expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1));
  const [post] = calls.filter((call) => call.method === 'POST');
  expect(post.path).toBe(`${RECORDS_PATH}:queued-export`);
  expect(post.body).toEqual({ q: 'First', sort: 'Title' });
});

test('a drag handle stub on the row start point renders in the leading cell of every row', async () => {
  await renderRows(
    {
      updateListRowStart: (cells: Item[], row: { ID: number }) => [
        ...cells,
        { name: 'drag', content: <button type="button">{`Drag ${row.ID}`}</button> },
      ],
    },
    {},
  );
  await flush();
  const rows = bodyRows();
  rows.forEach((row, index) => {
    const item = ROWS_LIST.items[index];
    const [first, second] = within(row).getAllByRole('cell');
    const buttons = within(first).getAllByRole('button');
    expect(buttons.map((button) => button.textContent)).toEqual([`Drag ${item.ID}`]);
    expect(within(second).getByRole('checkbox', { name: item.meta.title })).toBeTruthy();
    expect(within(row).getAllByRole('cell')).toHaveLength(headerCells().length);
  });
  const [firstHeader, secondHeader] = headerCells();
  expect(firstHeader.textContent).toBe('');
  expect(
    within(secondHeader).getByRole('checkbox', { name: 'Select all on this page' }),
  ).toBeTruthy();
});

const InlineAdd = ({ context }: { context: Context }) => {
  const [title, setTitle] = useState('');
  return (
    <>
      <label>
        New row title
        {/* eslint-disable-next-line jsx-a11y/control-has-associated-label -- the wrapping label names it */}
        <input type="text" value={title} onChange={(event) => setTitle(event.target.value)} />
      </label>
      <button
        type="button"
        onClick={() => {
          void (async () => {
            await callApi('POST', context.list, { body: { Title: title } });
            await context.refresh();
          })();
        }}
      >
        Add row
      </button>
    </>
  );
};

test('an inline add stub renders a row after the body rows, with hooks, and its save refreshes the list', async () => {
  const { api, gets } = await renderRows(
    {
      updateListAfterRows: (rows: Item[], context: Context) => [
        ...rows,
        { name: 'inline-add', content: <InlineAdd context={context} /> },
      ],
    },
    { [answerKey('POST', ROWS_URL)]: [201, { ID: 99 }] },
    21,
  );
  const input = await screen.findByRole('textbox', { name: 'New row title' });
  const allRows = screen.getAllByRole('row');
  const last = lastOf(allRows);
  expect(within(last).getByRole('textbox', { name: 'New row title' })).toBe(input);
  const cells = within(last).getAllByRole('cell');
  expect(cells).toHaveLength(1);
  expect(cells[0].getAttribute('colspan')).toBe(String(headerCells().length));
  expect(bodyRows()).toHaveLength(21);
  expect(lastOf(bodyRows())).toBe(last);
  await flush();
  const before = gets();
  await userEvent.type(input, 'Inline');
  await userEvent.click(screen.getByRole('button', { name: 'Add row' }));
  await waitFor(() => expect(gets()).toBe(before + 1));
  await flush();
  expect(gets()).toBe(before + 1);
  const posts = api.callsTo('POST', ROWS_URL);
  expect(posts).toHaveLength(1);
  expect(posts[0].body).toEqual({ Title: 'Inline' });
});
