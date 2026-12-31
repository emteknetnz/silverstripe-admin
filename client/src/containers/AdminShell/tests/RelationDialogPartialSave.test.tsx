import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type {
  ApiRecord,
  ErrorEnvelope,
  FormField,
  FormSchemaAnswer,
  PagedList,
} from '../../../contract/types';
import { API_URL, ROOT, flush, json } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import { configureApi } from '../../../lib/api/api';
import { DirtyRegistryProvider } from '../../../lib/form/dirty';
import { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { RelationGrid } from '../grid/RelationGrid';
import { inTurn, withTitle } from './recordActionsHarness';
import {
  answer,
  answerKey,
  defer,
  seedFieldFiles,
  stubApi,
  withExtraField,
  type Answers,
} from './recordHarness';

const ROWS_FIELD = getFixtureField('Rows', 'form-schema.fields-record-relations').field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const ROW_URL = '/admin/api/admin/fields-rows/1';
const ROW_SCHEMA_URL = `${ROW_URL}/schema`;
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const TYPES = readFixture<PagedList>('type-list.fields-rows');
const ROW = readFixture<ApiRecord>('record.fields-row');
const ROW_EDIT = readFixture<FormSchemaAnswer>('form-schema.fields-row-edit');
const VALIDATION = readFixture<ErrorEnvelope>('error.validation');
const QUESTION = 'You have unsaved changes. Close without saving?';

const withoutEditable = (field: FormField): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return { ...field, data: { ...field.data, relation: { ...relation, editable: [] } } };
};

const PLAIN_ROWS = withoutEditable(ROWS_FIELD);

/** A schema of the child with a class field, so a save of both fields has two steps */
const withClass = (source: FormSchemaAnswer, value: string): FormSchemaAnswer =>
  withExtraField(source, { name: 'ClassName', title: 'Class name', value });

const OPENING = withClass(ROW_EDIT, String(ROW.meta.className));
const SAVED = withClass(withTitle(ROW_EDIT, 'Row 1 edited'), 'OtherClass');
const TITLED: ApiRecord = { ...ROW, Title: 'Row 1 edited' };
const RECLASSED: ApiRecord = { ...TITLED, meta: { ...ROW.meta, className: 'OtherClass' } };

const refusedClass = answer(
  {
    status: 'error',
    errors: [{ ...VALIDATION.errors[0], field: 'ClassName', value: 'Class is wrong' }],
  },
  422,
);

beforeEach(() => {
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const bodyRows = () =>
  screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0);

const renderGrid = async () => {
  await seedFieldFiles(ROW_EDIT);
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <ToastsProvider>
        <DirtyRegistryProvider>
          <RelationGrid
            {...PLAIN_ROWS}
            value={undefined}
            onChange={vi.fn()}
            onBlur={vi.fn()}
            message={null}
            readOnly={PLAIN_ROWS.readOnly}
            describedBy={undefined}
          />
        </DirtyRegistryProvider>
      </ToastsProvider>
    </QueryClientProvider>,
  );
  await waitFor(() => expect(bodyRows()).toHaveLength(20));
};

const answers = (patch: () => Response | Promise<Response>): Answers => ({
  [answerKey('GET', ROWS_URL)]: answer(ROWS_LIST),
  [answerKey('GET', `${ROWS_URL}/types`)]: answer(TYPES),
  [answerKey('GET', ROW_URL)]: answer(ROW),
  [answerKey('GET', ROW_SCHEMA_URL)]: inTurn(answer(OPENING), answer(SAVED)),
  [answerKey('PATCH', ROW_URL)]: patch,
});

type Api = ReturnType<typeof stubApi>;

const listReads = (api: Api) =>
  api.calls.filter((call) => call.method === 'GET' && call.path === ROWS_URL);

const writes = (api: Api) => api.calls.filter((call) => call.method !== 'GET');

/** Opens Edit of the first row and changes the title and the class */
const editBoth = async () => {
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Edit' }));
  const dialog = await screen.findByRole('dialog', { name: 'Edit Row 1' });
  const titleBox = await within(dialog).findByRole<HTMLInputElement>('textbox', { name: 'Title' });
  const classBox = await within(dialog).findByRole<HTMLInputElement>('textbox', {
    name: 'Class name',
  });
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
  fireEvent.change(titleBox, { target: { value: 'Row 1 edited' } });
  fireEvent.change(classBox, { target: { value: 'OtherClass' } });
  return { dialog, classBox };
};

const save = (dialog: HTMLElement) =>
  userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));

const noDialog = () => waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

test('a save whose second step is refused reads the grid again, and the retry closes the dialog', async () => {
  const api = stubApi(answers(inTurn(answer(TITLED), refusedClass, answer(RECLASSED))));
  await renderGrid();
  const { dialog, classBox } = await editBoth();
  await save(dialog);
  expect(await within(dialog).findByText('Class is wrong')).toBeTruthy();
  await flush();
  expect(listReads(api)).toHaveLength(2);
  expect(screen.getByRole('dialog', { name: 'Edit Row 1' })).toBe(dialog);
  expect(classBox.value).toBe('OtherClass');
  await save(dialog);
  await noDialog();
  await waitFor(() => expect(listReads(api)).toHaveLength(3));
  expect(writes(api).map((call) => call.body)).toEqual([
    { Title: 'Row 1 edited' },
    { ClassName: 'OtherClass' },
    { ClassName: 'OtherClass' },
  ]);
});

test('a save refused at its first step reads nothing, and a full save reads the grid once', async () => {
  const api = stubApi(answers(inTurn(answer(VALIDATION, 422), answer(TITLED), answer(RECLASSED))));
  await renderGrid();
  const { dialog } = await editBoth();
  await save(dialog);
  expect(await within(dialog).findByText('Title is required')).toBeTruthy();
  await flush();
  expect(listReads(api)).toHaveLength(1);
  expect(screen.getByRole('dialog', { name: 'Edit Row 1' })).toBe(dialog);
  await save(dialog);
  await noDialog();
  await flush();
  expect(listReads(api)).toHaveLength(2);
  expect(writes(api)).toHaveLength(3);
});

test('a save that stops part of the way after the dialog was closed reads the grid again', async () => {
  const held = defer();
  const api = stubApi(answers(inTurn(() => held.pending, refusedClass)));
  await renderGrid();
  const { dialog } = await editBoth();
  await save(dialog);
  await waitFor(() => expect(writes(api)).toHaveLength(1));
  await userEvent.click(within(dialog).getByRole('button', { name: 'Close' }));
  const question = (await screen.findByText(QUESTION)).closest<HTMLElement>('[role="dialog"]')!;
  await userEvent.click(within(question).getByRole('button', { name: 'Close' }));
  await noDialog();
  held.release(json(200, TITLED));
  await waitFor(() => expect(writes(api)).toHaveLength(2));
  await waitFor(() => expect(listReads(api)).toHaveLength(2));
  await flush();
  expect(screen.queryByRole('dialog')).toBeNull();
});
