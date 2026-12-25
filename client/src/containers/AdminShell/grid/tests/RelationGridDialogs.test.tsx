import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type {
  ApiRecord,
  ErrorEnvelope,
  FormField,
  FormSchemaAnswer,
  PagedList,
} from '../../../../contract/types';
import { API_URL, ROOT, json, urlOf } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { DirtyRegistryProvider } from '../../../../lib/form/dirty';
import { ToastsProvider } from '../../../ToastsContainer/ToastsContainer';
import {
  answer,
  answerKey,
  pathOf,
  seedFieldFiles,
  stubApi,
  type Answers,
} from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

const RELATIONS = 'form-schema.fields-record-relations';
const ROWS_FIELD = getFixtureField('Rows', RELATIONS).field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const TYPES_URL = `${ROWS_URL}/types`;
const ROW_URL = '/admin/api/admin/fields-rows/1';
const ROW_SCHEMA_URL = `${ROW_URL}/schema`;
const ROW_2_URL = '/admin/api/admin/fields-rows/2';
const NEW_SCHEMA_URL = '/admin/api/admin/fields-rows/new/schema';
const ROW_CLASS = 'SilverStripe\\Admin\\Tests\\Contract\\ShellFixturesTest\\FieldsRow';
const SUB_CLASS = 'SilverStripe\\Admin\\Tests\\Contract\\ShellFixturesTest\\FieldsSubRow';
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const ROWS_PAGE_2 = readFixture<PagedList>('paged-list.fields-rows-page-2');
const TYPES = readFixture<PagedList>('type-list.fields-rows');
const ROW = readFixture<ApiRecord>('record.fields-row');
const ROW_EDIT = readFixture<FormSchemaAnswer>('form-schema.fields-row-edit');
const ROW_NEW = readFixture<FormSchemaAnswer>('form-schema.fields-row-new');
const ROW_NEW_SUB = readFixture<FormSchemaAnswer>('form-schema.fields-row-new-sub');
const CREATED = readFixture<ApiRecord>('record.fields-row-created');
const VALIDATION = readFixture<ErrorEnvelope>('error.validation');

type Calls = ReturnType<typeof stubApi>['calls'];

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

const renderGrid = async (field: FormField) => {
  await seedFieldFiles(ROW_EDIT, ROW_NEW, ROW_NEW_SUB);
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <ToastsProvider>
        <DirtyRegistryProvider>
          <RelationGrid
            {...field}
            value={undefined}
            onChange={vi.fn()}
            onBlur={vi.fn()}
            message={null}
            readOnly={field.readOnly}
            describedBy={undefined}
          />
        </DirtyRegistryProvider>
      </ToastsProvider>
    </QueryClientProvider>,
  );
};

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const waitForRows = (count: number) => waitFor(() => expect(bodyRows()).toHaveLength(count));

const actionsCell = (row: HTMLElement) => within(row).getAllByRole('cell').at(-1)!;

const editButton = (index: number) =>
  within(bodyRows()[index]).getByRole('button', { name: 'Edit' });

const baseAnswers = (): Answers => ({
  [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST),
  [answerKey('GET', TYPES_URL)]: answer(TYPES),
});

const editAnswers = (): Answers => ({
  ...baseAnswers(),
  [answerKey('GET', ROW_URL)]: answer(ROW),
  [answerKey('GET', ROW_SCHEMA_URL)]: answer(ROW_EDIT),
});

const addAnswers = (overrides: Answers = {}): Answers => ({
  ...baseAnswers(),
  [answerKey('GET', NEW_SCHEMA_URL)]: answer(ROW_NEW),
  [answerKey('POST', ROWS_URL)]: answer(CREATED, 201),
  ...overrides,
});

const pressEscape = () =>
  fireEvent.keyUp(document.activeElement!, { key: 'Escape', code: 'Escape', keyCode: 27 });

const waitForFocusInDialog = (dialog: HTMLElement) =>
  waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

const getsOf = (calls: Calls, path: string) =>
  calls.filter((call) => call.method === 'GET' && call.path === path);

const writes = (calls: Calls) => calls.filter((call) => call.method !== 'GET');

const closers = {
  Close: () =>
    fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Close' })),
  Escape: pressEscape,
};

const addButton = () => screen.findByRole('button', { name: 'Add' });

test('each row of an editable grid has an Edit button', async () => {
  stubApi(baseAnswers());
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  for (const row of bodyRows()) {
    const buttons = within(actionsCell(row)).getAllByRole('button', { name: 'Edit' });
    expect(buttons).toHaveLength(1);
    expect(buttons[0].getAttribute('type')).toBe('button');
  }
  expect(screen.queryByRole('dialog')).toBeNull();
});

test('Edit opens a modal dialog on the child record address, and focus moves into it', async () => {
  const api = stubApi(editAnswers());
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(editButton(0));
  const dialog = await screen.findByRole('dialog', { name: 'Edit Row 1' });
  expect(dialog.getAttribute('aria-modal')).toBe('true');
  const titleBox = await within(dialog).findByRole<HTMLInputElement>('textbox', { name: 'Title' });
  expect(titleBox.value).toBe('Row 1');
  expect(within(dialog).getAllByRole('button', { name: 'Save' })).toHaveLength(1);
  expect(getsOf(api.calls, ROW_URL)).toHaveLength(1);
  expect(getsOf(api.calls, ROW_SCHEMA_URL)).toHaveLength(1);
  expect(getsOf(api.calls, `${ROWS_URL}/1`)).toHaveLength(0);
  await waitForFocusInDialog(dialog);
});

test('a save in the Edit dialog patches the child, closes the dialog, reads the list again and returns focus', async () => {
  const api = stubApi({
    ...editAnswers(),
    [answerKey('PATCH', ROW_URL)]: answer({ ...ROW, Title: 'Row 1 edited' }),
  });
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(editButton(0));
  const dialog = await screen.findByRole('dialog', { name: 'Edit Row 1' });
  await waitForFocusInDialog(dialog);
  const titleBox = await within(dialog).findByRole('textbox', { name: 'Title' });
  fireEvent.change(titleBox, { target: { value: 'Row 1 edited' } });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getsOf(api.calls, ROWS_URL)).toHaveLength(2);
    expect(document.activeElement).toBe(editButton(0));
  });
  const patches = api.calls.filter((call) => call.method === 'PATCH');
  expect(patches).toHaveLength(1);
  expect(patches[0].path).toBe(ROW_URL);
  expect(patches[0].body).toEqual({ Title: 'Row 1 edited' });
  expect(patches[0].headers.get('If-Match')).toBe('<etag>');
  expect(writes(api.calls).filter((call) => call.path.startsWith(ROWS_URL))).toEqual([]);
});

test.each(Object.entries(closers))(
  'the %s control closes the Edit dialog, sends nothing and returns focus',
  async (_name, close) => {
    const api = stubApi({
      ...editAnswers(),
      [answerKey('GET', ROW_2_URL)]: answer(ROW),
      [answerKey('GET', `${ROW_2_URL}/schema`)]: answer(ROW_EDIT),
    });
    await renderGrid(PLAIN_ROWS);
    await waitForRows(20);
    await userEvent.click(editButton(1));
    const dialog = await screen.findByRole('dialog', { name: 'Edit Row 2' });
    await waitForFocusInDialog(dialog);
    close();
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.activeElement).toBe(editButton(1));
    });
    expect(writes(api.calls)).toEqual([]);
    expect(getsOf(api.calls, ROWS_URL)).toHaveLength(1);
  },
);

test('a delete confirmed in the Edit dialog sends one DELETE, closes the dialog, reads the list again and focuses the caption', async () => {
  const api = stubApi({
    ...editAnswers(),
    [answerKey('DELETE', ROW_URL)]: () => new Response(null, { status: 204 }),
  });
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(editButton(0));
  const dialog = await screen.findByRole('dialog', { name: 'Edit Row 1' });
  await waitForFocusInDialog(dialog);
  await userEvent.click(await within(dialog).findByRole('button', { name: 'Delete' }));
  const confirm = await screen.findByRole('dialog', { name: 'Delete record' });
  await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getsOf(api.calls, ROWS_URL)).toHaveLength(2);
    expect(document.activeElement?.tagName).toBe('CAPTION');
  });
  const deletes = api.calls.filter((call) => call.method === 'DELETE');
  expect(deletes).toHaveLength(1);
  expect(deletes[0].path).toBe(ROW_URL);
});

test('with several types, Add requests the types once and shows the Type select before Add', async () => {
  const calls: Calls = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input, init) => {
      const url = urlOf(input);
      const path = pathOf(url);
      calls.push({
        method: init?.method ?? 'GET',
        path,
        url,
        headers: new Headers(init?.headers),
        body: undefined,
      });
      if (path === TYPES_URL) {
        return Promise.resolve(json(200, TYPES));
      }
      const offset = new URL(url, 'http://x').searchParams.get('offset');
      return Promise.resolve(json(200, offset === '20' ? ROWS_PAGE_2 : ROWS_LIST));
    }),
  );
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(screen.getByRole('button', { name: 'Next' }));
  await waitForRows(5);
  expect(getsOf(calls, TYPES_URL)).toHaveLength(1);
  const select = await screen.findByRole<HTMLSelectElement>('combobox', { name: 'Type' });
  expect(
    within(select)
      .getAllByRole('option')
      .map((option) => option.textContent),
  ).toEqual(['Fields Row', 'Fields Sub Row']);
  expect(select.value).toBe(ROW_CLASS);
  const add = screen.getByRole('button', { name: 'Add' });
  expect(select.compareDocumentPosition(add) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
});

test('Add opens the create dialog for the selected class and creates through the relation list', async () => {
  const api = stubApi(addAnswers());
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(await addButton());
  const dialog = await screen.findByRole('dialog', { name: 'Add Fields Row' });
  await waitForFocusInDialog(dialog);
  const schemaCalls = getsOf(api.calls, NEW_SCHEMA_URL);
  expect(schemaCalls).toHaveLength(1);
  expect(new URL(schemaCalls[0].url, 'http://x').searchParams.get('context[class]')).toBe(
    ROW_CLASS,
  );
  expect(getsOf(api.calls, `${ROWS_URL}/new/schema`)).toHaveLength(0);
  const titleBox = await within(dialog).findByRole('textbox', { name: 'Title' });
  fireEvent.change(titleBox, { target: { value: 'Created row' } });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(getsOf(api.calls, ROWS_URL)).toHaveLength(2);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add' }));
  });
  const posts = api.calls.filter((call) => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0].path).toBe(ROWS_URL);
  expect(posts[0].body).toEqual({ ClassName: ROW_CLASS, Title: 'Created row' });
  expect(posts[0].headers.has('If-Match')).toBe(false);
});

test('choosing the second type opens that class form and posts its ClassName', async () => {
  const api = stubApi(addAnswers({ [answerKey('GET', NEW_SCHEMA_URL)]: answer(ROW_NEW_SUB) }));
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  const select = await screen.findByRole('combobox', { name: 'Type' });
  await userEvent.selectOptions(select, 'Fields Sub Row');
  await userEvent.click(screen.getByRole('button', { name: 'Add' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add Fields Sub Row' });
  expect(await within(dialog).findByRole('spinbutton', { name: 'Quantity' })).toBeTruthy();
  const schemaCalls = getsOf(api.calls, NEW_SCHEMA_URL);
  expect(new URL(schemaCalls[0].url, 'http://x').searchParams.get('context[class]')).toBe(
    SUB_CLASS,
  );
  fireEvent.change(within(dialog).getByRole('textbox', { name: 'Title' }), {
    target: { value: 'Sub row' },
  });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const posts = api.calls.filter((call) => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0].body).toEqual({ ClassName: SUB_CLASS, Title: 'Sub row' });
});

test('a create that fails keeps the dialog open and shows the error in it', async () => {
  const api = stubApi(addAnswers({ [answerKey('POST', ROWS_URL)]: answer(VALIDATION, 422) }));
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(await addButton());
  const dialog = await screen.findByRole('dialog', { name: 'Add Fields Row' });
  const titleBox = await within(dialog).findByRole<HTMLInputElement>('textbox', {
    name: 'Title',
  });
  fireEvent.change(titleBox, { target: { value: 'x' } });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  expect(await within(dialog).findByText('Title is required')).toBeTruthy();
  expect(screen.getByRole('dialog', { name: 'Add Fields Row' })).toBe(dialog);
  expect(within(dialog).getByRole<HTMLInputElement>('textbox', { name: 'Title' }).value).toBe('x');
  expect(getsOf(api.calls, ROWS_URL)).toHaveLength(1);
});

test.each(Object.entries(closers))(
  'the %s control closes the Add dialog, sends nothing and returns focus to Add',
  async (_name, close) => {
    const api = stubApi(addAnswers());
    await renderGrid(PLAIN_ROWS);
    await waitForRows(20);
    await userEvent.click(await addButton());
    const dialog = await screen.findByRole('dialog', { name: 'Add Fields Row' });
    await waitForFocusInDialog(dialog);
    close();
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).toBeNull();
      expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Add' }));
    });
    expect(api.calls.filter((call) => call.method === 'POST')).toEqual([]);
  },
);

test('one creatable class shows no Type select, and Add opens that class', async () => {
  stubApi(
    addAnswers({
      [answerKey('GET', TYPES_URL)]: answer({ ...TYPES, items: [TYPES.items[0]], total: 1 }),
    }),
  );
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  await userEvent.click(await addButton());
  expect(screen.queryByRole('combobox', { name: 'Type' })).toBeNull();
  expect(await screen.findByRole('dialog', { name: 'Add Fields Row' })).toBeTruthy();
});

test.each([
  {
    name: 'the types list is empty',
    field: PLAIN_ROWS,
    answers: { [answerKey('GET', TYPES_URL)]: answer({ ...TYPES, items: [], total: 0 }) },
    typesCalls: 1,
  },
  {
    name: 'canCreate is false',
    field: withRelation(PLAIN_ROWS, { canCreate: false }),
    answers: {},
    typesCalls: 0,
  },
])('no Add button shows when $name', async ({ field, answers, typesCalls }) => {
  const api = stubApi({ ...baseAnswers(), ...answers });
  await renderGrid(field);
  await waitForRows(20);
  await waitFor(() => expect(getsOf(api.calls, TYPES_URL)).toHaveLength(typesCalls));
  expect(screen.queryByRole('button', { name: 'Add' })).toBeNull();
  expect(screen.queryByRole('combobox', { name: 'Type' })).toBeNull();
  for (const row of bodyRows()) {
    expect(within(actionsCell(row)).getAllByRole('button', { name: 'Edit' })).toHaveLength(1);
  }
});

test('the Type select has a visible label', async () => {
  stubApi(baseAnswers());
  await renderGrid(PLAIN_ROWS);
  await waitForRows(20);
  const select = await screen.findByRole<HTMLSelectElement>('combobox', { name: 'Type' });
  expect(select.labels).toHaveLength(1);
  const label = select.labels[0];
  expect(label.textContent?.trim()).toBe('Type');
  expect(label.className).not.toContain('visually-hidden');
  expect(label.className).not.toContain('sr-only');
});
