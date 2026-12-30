import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, vi } from 'vitest';
import { readFixture } from '../../../contract/tests/readFixture';
import type { ApiRecord, FormField, FormSchemaAnswer, PagedList } from '../../../contract/types';
import { json } from '../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../fields/tests/fixtureField';
import { DirtyRegistryProvider } from '../../../lib/form/dirty';
import { ToastsProvider } from '../../ToastsContainer/ToastsContainer';
import { RelationGrid } from '../grid/RelationGrid';
import { setUpApi } from './recordActionsHarness';
import { answer, answerKey, defer, seedFieldFiles, stubApi } from './recordHarness';

const ROWS_FIELD = getFixtureField('Rows', 'form-schema.fields-record-relations').field;
export const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
export const ROW_URL = '/admin/api/admin/fields-rows/1';
export const ROW_SCHEMA_URL = `${ROW_URL}/schema`;
export const ROW = readFixture<ApiRecord>('record.fields-row');
export const ROW_EDIT = readFixture<FormSchemaAnswer>('form-schema.fields-row-edit');
const ROW_NEW = readFixture<FormSchemaAnswer>('form-schema.fields-row-new');
const ROW_NEW_SUB = readFixture<FormSchemaAnswer>('form-schema.fields-row-new-sub');
const ROW_CREATED = readFixture<ApiRecord>('record.fields-row-created');

const childOfRow = (field: FormField): FormField => {
  const relation: unknown = field.data?.relation;
  if (typeof relation !== 'object' || relation === null) {
    throw new Error('The recorded field has no relation');
  }
  return {
    ...field,
    data: { ...field.data, relation: { ...relation, editable: [], foreignKey: 'ParentID' } },
  };
};

/** A has_many grid with its rows read, and the POST of its Add dialog held */
export const openGrid = async () => {
  await seedFieldFiles(ROW_EDIT, ROW_NEW, ROW_NEW_SUB);
  const held = defer();
  const api = stubApi({
    [answerKey('GET', ROWS_URL)]: answer(readFixture<PagedList>('paged-list.fields-rows')),
    [answerKey('GET', `${ROWS_URL}/types`)]: answer(
      readFixture<PagedList>('type-list.fields-rows'),
    ),
    [answerKey('GET', '/admin/api/admin/fields-rows/new/schema')]: answer(ROW_NEW),
    [answerKey('POST', ROWS_URL)]: () => held.pending,
    [answerKey('GET', ROW_URL)]: answer(ROW),
    [answerKey('GET', ROW_SCHEMA_URL)]: answer(ROW_EDIT),
    [answerKey('PATCH', ROW_URL)]: answer({ ...ROW, Title: 'Created row plus' }),
  });
  setUpApi();
  const field = childOfRow(ROWS_FIELD);
  render(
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
  await waitFor(() =>
    expect(
      screen.queryAllByRole('row').filter((row) => within(row).queryAllByRole('cell').length > 0),
    ).toHaveLength(20),
  );
  await screen.findByRole('button', { name: 'Add' });
  return { api, release: () => held.release(json(201, ROW_CREATED)) };
};

export const addButton = () => screen.getByRole('button', { name: 'Add' });

/** Clicks "Add" and waits for the Title box of the create dialog */
export const openAddDialog = async () => {
  await userEvent.click(addButton());
  const dialog = await screen.findByRole('dialog', { name: 'Add Fields Row' });
  const titleBox = await within(dialog).findByRole<HTMLInputElement>('textbox', { name: 'Title' });
  return { dialog, titleBox };
};
