import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { ApiRecord, FormField, FormSchemaAnswer, PagedList } from '../../../../contract/types';
import { API_URL, ROOT } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { DirtyRegistryProvider } from '../../../../lib/form/dirty';
import { ToastsProvider } from '../../../ToastsContainer/ToastsContainer';
import {
  answer,
  answerKey,
  seedFieldFiles,
  stubApi,
  type Answers,
} from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

const ROWS_FIELD = getFixtureField('Rows', 'form-schema.fields-record-relations').field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const TYPES_URL = `${ROWS_URL}/types`;
const ROW_URL = '/admin/api/admin/fields-rows/1';
const ROW_SCHEMA_URL = `${ROW_URL}/schema`;
const NEW_SCHEMA_URL = '/admin/api/admin/fields-rows/new/schema';
const ROW_CLASS = 'SilverStripe\\Admin\\Tests\\Contract\\ShellFixturesTest\\FieldsRow';
const ROW = readFixture<ApiRecord>('record.fields-row');
const ROW_EDIT = readFixture<FormSchemaAnswer>('form-schema.fields-row-edit');
const ROW_NEW = readFixture<FormSchemaAnswer>('form-schema.fields-row-new');
const ROW_NEW_SUB = readFixture<FormSchemaAnswer>('form-schema.fields-row-new-sub');

const withRelation = (field: FormField, changes: Record<string, unknown>): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return { ...field, data: { ...field.data, relation: { ...relation, ...changes } } };
};

const CHILD_OF_ROW = withRelation(ROWS_FIELD, { editable: [], foreignKey: 'ParentID' });
const NO_FOREIGN_KEY = withRelation(ROWS_FIELD, { editable: [], foreignKey: null });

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

const baseAnswers = (): Answers => ({
  [answerKey('GET', ROWS_URL)]: answer(readFixture<PagedList>('paged-list.fields-rows')),
  [answerKey('GET', TYPES_URL)]: answer(readFixture<PagedList>('type-list.fields-rows')),
});

const addAnswers = (): Answers => ({
  ...baseAnswers(),
  [answerKey('GET', NEW_SCHEMA_URL)]: answer(ROW_NEW),
  [answerKey('POST', ROWS_URL)]: answer(readFixture<ApiRecord>('record.fields-row-created'), 201),
});

const editAnswers = (): Answers => ({
  ...baseAnswers(),
  [answerKey('GET', ROW_URL)]: answer(ROW),
  [answerKey('GET', ROW_SCHEMA_URL)]: answer(ROW_EDIT),
  [answerKey('PATCH', ROW_URL)]: answer({ ...ROW, Title: 'Row 1 edited' }),
});

const expectNoParentField = (dialog: HTMLElement) => {
  expect(within(dialog).queryAllByText('Parent')).toHaveLength(0);
  expect(within(dialog).queryAllByText(/ApiSinglePicker/)).toHaveLength(0);
};

test('the Add dialog of a has_many grid leaves out the foreignKey field and does not send it', async () => {
  const api = stubApi(addAnswers());
  await renderGrid(CHILD_OF_ROW);
  await waitForRows(20);
  await userEvent.click(await screen.findByRole('button', { name: 'Add' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add Fields Row' });
  const titleBox = await within(dialog).findByRole('textbox', { name: 'Title' });
  expectNoParentField(dialog);
  fireEvent.change(titleBox, { target: { value: 'Created row' } });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const posts = api.calls.filter((call) => call.method === 'POST');
  expect(posts).toHaveLength(1);
  expect(posts[0].path).toBe(ROWS_URL);
  expect(posts[0].body).toEqual({ ClassName: ROW_CLASS, Title: 'Created row' });
  expect(posts[0].body).not.toHaveProperty('ParentID');
});

test('the Edit dialog of a has_many grid leaves out the foreignKey field and does not send it', async () => {
  const api = stubApi(editAnswers());
  await renderGrid(CHILD_OF_ROW);
  await waitForRows(20);
  await userEvent.click(within(bodyRows()[0]).getByRole('button', { name: 'Edit' }));
  const dialog = await screen.findByRole('dialog', { name: 'Edit Row 1' });
  const titleBox = await within(dialog).findByRole('textbox', { name: 'Title' });
  expectNoParentField(dialog);
  fireEvent.change(titleBox, { target: { value: 'Row 1 edited' } });
  await userEvent.click(within(dialog).getByRole('button', { name: 'Save' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  const patches = api.calls.filter((call) => call.method === 'PATCH');
  expect(patches).toHaveLength(1);
  expect(patches[0].path).toBe(ROW_URL);
  expect(patches[0].body).toEqual({ Title: 'Row 1 edited' });
  expect(patches[0].body).not.toHaveProperty('ParentID');
});

test('with a null foreignKey the Add dialog keeps every field', async () => {
  stubApi(addAnswers());
  await renderGrid(NO_FOREIGN_KEY);
  await waitForRows(20);
  await userEvent.click(await screen.findByRole('button', { name: 'Add' }));
  const dialog = await screen.findByRole('dialog', { name: 'Add Fields Row' });
  await within(dialog).findByRole('textbox', { name: 'Title' });
  expect(within(dialog).getAllByText('Parent').length).toBeGreaterThan(0);
});
