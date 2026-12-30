/* eslint-disable max-lines -- every case of a relation dialog's question, which one command runs */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { act, type ReactNode } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type {
  ApiRecord,
  ErrorEnvelope,
  FormField,
  FormSchemaAnswer,
  PagedList,
} from '../../../../contract/types';
import { API_URL, ROOT, flush, json } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { DirtyRegistryProvider } from '../../../../lib/form/dirty';
import { ToastsProvider } from '../../../ToastsContainer/ToastsContainer';
import { inTurn, withTitle } from '../../tests/recordActionsHarness';
import {
  RegistryProbe,
  answer,
  answerKey,
  defer,
  seedFieldFiles,
  stubApi,
  type Answers,
} from '../../tests/recordHarness';
import { RelationEditDialog } from '../RelationDialogs';
import { RelationGrid } from '../RelationGrid';

const ROWS_FIELD = getFixtureField('Rows', 'form-schema.fields-record-relations').field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const ROW_URL = '/admin/api/admin/fields-rows/1';
const ROW_SCHEMA_URL = `${ROW_URL}/schema`;
const ROW_2_URL = '/admin/api/admin/fields-rows/2';
const NEW_SCHEMA_URL = '/admin/api/admin/fields-rows/new/schema';
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const TYPES = readFixture<PagedList>('type-list.fields-rows');
const ROW = readFixture<ApiRecord>('record.fields-row');
const ROW_EDIT = readFixture<FormSchemaAnswer>('form-schema.fields-row-edit');
const ROW_NEW = readFixture<FormSchemaAnswer>('form-schema.fields-row-new');
const ROW_NEW_SUB = readFixture<FormSchemaAnswer>('form-schema.fields-row-new-sub');
const CREATED = readFixture<ApiRecord>('record.fields-row-created');
const VALIDATION = readFixture<ErrorEnvelope>('error.validation');
const QUESTION = 'You have unsaved changes. Close without saving?';

type Calls = ReturnType<typeof stubApi>['calls'];

const withoutEditable = (field: FormField): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return { ...field, data: { ...field.data, relation: { ...relation, editable: [] } } };
};

const PLAIN_ROWS = withoutEditable(ROWS_FIELD);

beforeEach(() => {
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const renderInShell = async (children: ReactNode) => {
  await seedFieldFiles(ROW_EDIT, ROW_NEW, ROW_NEW_SUB);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const tree = (next: ReactNode) => (
    <QueryClientProvider client={client}>
      <ToastsProvider>
        <DirtyRegistryProvider>
          {next}
          <RegistryProbe />
        </DirtyRegistryProvider>
      </ToastsProvider>
    </QueryClientProvider>
  );
  const view = render(tree(children));
  return { rerender: (next: ReactNode) => view.rerender(tree(next)) };
};

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const renderGrid = async () => {
  await renderInShell(
    <RelationGrid
      {...PLAIN_ROWS}
      value={undefined}
      onChange={vi.fn()}
      onBlur={vi.fn()}
      message={null}
      readOnly={PLAIN_ROWS.readOnly}
      describedBy={undefined}
    />,
  );
  await waitFor(() => expect(bodyRows()).toHaveLength(20));
};

const editButton = (index: number) =>
  within(bodyRows()[index]).getByRole('button', { name: 'Edit' });

const addButton = () => screen.getByRole('button', { name: 'Add' });

const baseAnswers = (): Answers => ({
  [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST),
  [answerKey('GET', `${ROWS_URL}/types`)]: answer(TYPES),
});

const editAnswers = (overrides: Answers = {}): Answers => ({
  ...baseAnswers(),
  [answerKey('GET', ROW_URL)]: answer(ROW),
  [answerKey('GET', ROW_SCHEMA_URL)]: answer(ROW_EDIT),
  ...overrides,
});

const addAnswers = (overrides: Answers = {}): Answers => ({
  ...baseAnswers(),
  [answerKey('GET', NEW_SCHEMA_URL)]: answer(ROW_NEW),
  [answerKey('POST', ROWS_URL)]: answer(CREATED, 201),
  ...overrides,
});

// user-event sends keyCode 0 and reactstrap closes on keyCode 27, so the key press is fired by hand
const pressEscape = () => {
  const key = { key: 'Escape', code: 'Escape', keyCode: 27 };
  fireEvent.keyDown(document.activeElement!, key);
  fireEvent.keyUp(document.activeElement!, key);
};

const waitForFocusIn = (dialog: HTMLElement) =>
  waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));

const getsOf = (calls: Calls, path: string) =>
  calls.filter((call) => call.method === 'GET' && call.path === path);

const writes = (calls: Calls) => calls.filter((call) => call.method !== 'GET');

const titleIn = (dialog: HTMLElement) =>
  within(dialog).getByRole<HTMLInputElement>('textbox', { name: 'Title' });

/** Waits for the dialog, its "Title" box and the focus in it */
const findForm = async (name: string) => {
  const dialog = await screen.findByRole('dialog', { name });
  const titleBox = await within(dialog).findByRole<HTMLInputElement>('textbox', { name: 'Title' });
  await waitForFocusIn(dialog);
  return { dialog, titleBox };
};

const openEdit = async (index: number, name: string) => {
  await userEvent.click(editButton(index));
  return findForm(name);
};

const openAdd = async () => {
  await userEvent.click(await screen.findByRole('button', { name: 'Add' }));
  return findForm('Add Fields Row');
};

const type = (titleBox: HTMLElement, value: string) =>
  fireEvent.change(titleBox, { target: { value } });

const closers = {
  Escape: (dialog: HTMLElement) => {
    act(() => titleIn(dialog).focus());
    return Promise.resolve(pressEscape());
  },
  'close button': async (dialog: HTMLElement) =>
    userEvent.click(within(dialog).getByRole('button', { name: 'Close' })),
};

const findQuestion = async () =>
  (await screen.findByText(QUESTION)).closest<HTMLElement>('[role="dialog"]')!;

const answerQuestion = async (name: 'Close' | 'Stay') => {
  const question = await findQuestion();
  await userEvent.click(within(question).getByRole('button', { name }));
  await waitFor(() => expect(screen.queryByText(QUESTION)).toBeNull());
};

const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

test.each(Object.entries(closers))(
  'an edited Edit dialog asks on %s, Stay keeps the edit and Close drops it',
  async (_name, close) => {
    const api = stubApi(editAnswers());
    await renderGrid();
    const { dialog, titleBox } = await openEdit(0, 'Edit Row 1');
    type(titleBox, 'Row 1 edited');
    expect(await screen.findByText('registry dirty')).toBeTruthy();
    await close(dialog);
    await answerQuestion('Stay');
    expect(screen.getByRole('dialog', { name: 'Edit Row 1' })).toBe(dialog);
    expect(titleIn(dialog).value).toBe('Row 1 edited');
    await waitForFocusIn(dialog);
    await close(dialog);
    await answerQuestion('Close');
    await noDialog();
    expect(screen.getByText('registry clean')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(editButton(0)));
    expect(writes(api.calls)).toEqual([]);
    expect(getsOf(api.calls, ROWS_URL)).toHaveLength(1);
    const reopened = await openEdit(0, 'Edit Row 1');
    expect(reopened.titleBox.value).toBe('Row 1');
  },
);

test.each(Object.entries(closers))(
  'an edited Add dialog asks on %s, Stay keeps the edit and Close drops it',
  async (_name, close) => {
    const api = stubApi(addAnswers());
    await renderGrid();
    const { dialog, titleBox } = await openAdd();
    type(titleBox, 'Half a row');
    expect(await screen.findByText('registry dirty')).toBeTruthy();
    await close(dialog);
    await answerQuestion('Stay');
    expect(screen.getByRole('dialog', { name: 'Add Fields Row' })).toBe(dialog);
    expect(titleIn(dialog).value).toBe('Half a row');
    await waitForFocusIn(dialog);
    await close(dialog);
    await answerQuestion('Close');
    await noDialog();
    expect(screen.getByText('registry clean')).toBeTruthy();
    await waitFor(() => expect(document.activeElement).toBe(addButton()));
    expect(writes(api.calls)).toEqual([]);
    expect(getsOf(api.calls, ROWS_URL)).toHaveLength(1);
    const reopened = await openAdd();
    expect(reopened.titleBox.value).toBe('');
  },
);

test('the Edit dialog stays open when the user typed during its save', async () => {
  const held = defer();
  const api = stubApi(
    editAnswers({
      [answerKey('PATCH', ROW_URL)]: inTurn(
        () => held.pending,
        answer({ ...ROW, Title: 'Row 1 edited more' }),
      ),
      [answerKey('GET', ROW_SCHEMA_URL)]: inTurn(
        answer(ROW_EDIT),
        answer({ ...withTitle(ROW_EDIT, 'Row 1 edited'), etag: '"r2"' }),
        answer({ ...withTitle(ROW_EDIT, 'Row 1 edited more'), etag: '"r3"' }),
      ),
    }),
  );
  await renderGrid();
  const { dialog, titleBox } = await openEdit(0, 'Edit Row 1');
  type(titleBox, 'Row 1 edited');
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(writes(api.calls)).toHaveLength(1));
  type(titleBox, 'Row 1 edited more');
  held.release(json(200, { ...ROW, Title: 'Row 1 edited' }));
  await waitFor(() => expect(getsOf(api.calls, ROWS_URL)).toHaveLength(2));
  await flush();
  expect(screen.getByRole('dialog', { name: 'Edit Row 1' })).toBe(dialog);
  expect(titleIn(dialog).value).toBe('Row 1 edited more');
  expect(screen.getByText('registry dirty')).toBeTruthy();
  expect(screen.queryByText(QUESTION)).toBeNull();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await noDialog();
  expect(screen.queryByText(QUESTION)).toBeNull();
  const patches = writes(api.calls);
  expect(patches).toHaveLength(2);
  expect(patches[1].body).toEqual({ Title: 'Row 1 edited more' });
  expect(patches[1].headers.get('If-Match')).toBe('"r2"');
  await waitFor(() => expect(getsOf(api.calls, ROWS_URL)).toHaveLength(3));
  await waitFor(() => expect(document.activeElement).toBe(editButton(0)));
});

test.each([
  {
    name: 'the Edit dialog',
    answers: () =>
      editAnswers({
        [answerKey('PATCH', ROW_URL)]: inTurn(
          answer(VALIDATION, 422),
          answer({ ...ROW, Title: 'Better title' }),
        ),
        [answerKey('GET', ROW_SCHEMA_URL)]: inTurn(
          answer(ROW_EDIT),
          answer(withTitle(ROW_EDIT, 'Better title')),
        ),
      }),
    open: () => openEdit(0, 'Edit Row 1'),
    opener: () => editButton(0),
  },
  {
    name: 'the Add dialog',
    answers: () =>
      addAnswers({
        [answerKey('POST', ROWS_URL)]: inTurn(answer(VALIDATION, 422), answer(CREATED, 201)),
      }),
    open: openAdd,
    opener: addButton,
  },
])(
  'a refused save keeps $name guarded, and the retry closes it with no question',
  async ({ answers, open, opener }) => {
    const api = stubApi(answers());
    await renderGrid();
    const { dialog, titleBox } = await open();
    type(titleBox, 'x');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    expect(await within(dialog).findByText('Title is required')).toBeTruthy();
    await closers.Escape(dialog);
    await answerQuestion('Stay');
    expect(dialog.isConnected).toBe(true);
    expect(titleIn(dialog).value).toBe('x');
    type(titleIn(dialog), 'Better title');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
    await noDialog();
    expect(screen.queryByText(QUESTION)).toBeNull();
    expect(writes(api.calls)).toHaveLength(2);
    expect(writes(api.calls)[1].body).toMatchObject({ Title: 'Better title' });
    await waitFor(() => expect(document.activeElement).toBe(opener()));
  },
);

test('an answer that comes after the dialog was closed leaves the dialog of another row alone', async () => {
  const held = defer();
  const api = stubApi(
    editAnswers({
      [answerKey('PATCH', ROW_URL)]: () => held.pending,
      [answerKey('GET', ROW_2_URL)]: answer(ROW),
      [answerKey('GET', `${ROW_2_URL}/schema`)]: answer(ROW_EDIT),
    }),
  );
  await renderGrid();
  const first = await openEdit(0, 'Edit Row 1');
  type(first.titleBox, 'Row 1 edited');
  await userEvent.click(within(first.dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(writes(api.calls)).toHaveLength(1));
  await closers['close button'](first.dialog);
  await answerQuestion('Close');
  await noDialog();
  const second = await openEdit(1, 'Edit Row 2');
  type(second.titleBox, 'Second edit');
  held.release(json(200, { ...ROW, Title: 'Row 1 edited' }));
  await waitFor(() => expect(getsOf(api.calls, ROWS_URL)).toHaveLength(2));
  await flush();
  expect(screen.getByRole('dialog', { name: 'Edit Row 2' })).toBe(second.dialog);
  expect(titleIn(second.dialog).value).toBe('Second edit');
  expect(screen.queryByText(QUESTION)).toBeNull();
});

test('an Edit dialog rendered again with changed props keeps its edit and its question', async () => {
  stubApi(editAnswers());
  const firstClose = vi.fn();
  const secondClose = vi.fn();
  const dialogWith = (label: string, onClose: () => void) => (
    <RelationEditDialog
      recordUrl={ROW_URL}
      label={label}
      omitFieldName={null}
      onClose={onClose}
      onSaved={vi.fn()}
      onDeleted={vi.fn()}
    />
  );
  const view = await renderInShell(dialogWith('One', firstClose));
  const { titleBox } = await findForm('Edit One');
  type(titleBox, 'Row 1 edited');
  view.rerender(dialogWith('Two', secondClose));
  const dialog = screen.getByRole('dialog', { name: 'Edit Two' });
  expect(titleIn(dialog).value).toBe('Row 1 edited');
  await closers.Escape(dialog);
  const question = await findQuestion();
  expect(firstClose).not.toHaveBeenCalled();
  expect(secondClose).not.toHaveBeenCalled();
  await userEvent.click(within(question).getByRole('button', { name: 'Close' }));
  await waitFor(() => expect(secondClose).toHaveBeenCalledTimes(1));
  expect(firstClose).not.toHaveBeenCalled();
});

test('Delete in an edited Edit dialog: Escape cancels the delete only, and a delete asks nothing more', async () => {
  const api = stubApi(
    editAnswers({
      [answerKey('DELETE', ROW_URL)]: () => new Response(null, { status: 204 }),
    }),
  );
  await renderGrid();
  const { dialog, titleBox } = await openEdit(0, 'Edit Row 1');
  type(titleBox, 'Row 1 edited');
  await userEvent.click(await within(dialog).findByRole('button', { name: 'Delete' }));
  await waitForFocusIn(await screen.findByRole('dialog', { name: 'Delete record' }));
  pressEscape();
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Delete record' })).toBeNull());
  expect(screen.getByRole('dialog', { name: 'Edit Row 1' })).toBe(dialog);
  expect(titleIn(dialog).value).toBe('Row 1 edited');
  expect(screen.queryByText(QUESTION)).toBeNull();
  await userEvent.click(within(dialog).getByRole('button', { name: 'Delete' }));
  const confirm = await screen.findByRole('dialog', { name: 'Delete record' });
  await userEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));
  await noDialog();
  expect(writes(api.calls).map((call) => call.method)).toEqual(['DELETE']);
  expect(screen.queryByText(QUESTION)).toBeNull();
});
