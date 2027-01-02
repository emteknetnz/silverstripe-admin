import path from 'node:path';
import {
  QueryClient,
  QueryClientProvider,
  keepPreviousData,
  useMutation,
} from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { readExports } from '../../contract/snapshot';
import { readFixture } from '../../contract/tests/readFixture';
import type { PagedList } from '../../contract/types';
import { ListGrid } from '../../containers/AdminShell/grid/ListGrid';
import { ListTable } from '../../containers/AdminShell/grid/ListTable';
import { RelationGrid } from '../../containers/AdminShell/grid/RelationGrid';
import {
  useList,
  useLocalListState,
  useUrlListState,
} from '../../containers/AdminShell/grid/useList';
import { useApiRoot } from '../../containers/AdminShell/ApiRootContext';
import { openModal, toast } from '../../containers/AdminShell/services';
import { FormEditScreen } from '../../containers/AdminShell/FormEditScreen';
import { Tree } from '../../containers/AdminShell/tree/Tree';
import { useDirtyRegistry, useReportDirty } from '../../lib/form/dirty';
import { useField, useFieldValue, useFormState, useFormValues } from '../../lib/form/hooks';
import ApiTreePicker from '../../fields/ApiTreePicker';
import StatusBadge from '../../components/StatusBadge/StatusBadge';
import { configureApi, getApiUrl } from '../../lib/api/api';
import * as library from '../library';
import { API_URL, ROOT, json, urlOf } from './shellHarness';

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

test('the library exports the shell own form hooks', () => {
  expect(library.useField).toBe(useField);
  expect(library.useFieldValue).toBe(useFieldValue);
  expect(library.useFormState).toBe(useFormState);
  expect(library.useFormValues).toBe(useFormValues);
});

test('the library exports the shell own dirty registry hooks', () => {
  expect(library.useDirtyRegistry).toBe(useDirtyRegistry);
  expect(library.useReportDirty).toBe(useReportDirty);
});

test('the library exports the shell own FormEditScreen', () => {
  expect(library.FormEditScreen).toBe(FormEditScreen);
});

test('the library exports the list hook, the table view and both grids', () => {
  expect(library.useList).toBe(useList);
  expect(library.ListTable).toBe(ListTable);
  expect(library.ListGrid).toBe(ListGrid);
  expect(library.RelationGrid).toBe(RelationGrid);
});

test('the library exports the props types of the list parts', () => {
  const lines = readExports(path.resolve(import.meta.dirname, '../library.ts'));
  for (const name of ['UseListOptions', 'ListTableProps', 'ListGridProps', 'FieldProps']) {
    expect(
      lines.some((line) => line.startsWith(`type ${name}: `)),
      name,
    ).toBe(true);
  }
}, 60_000);

test('the library exports both list states', () => {
  expect(library.useUrlListState).toBe(useUrlListState);
  expect(library.useLocalListState).toBe(useLocalListState);
});

test('the library exports the list types an extension needs', () => {
  const lines = readExports(path.resolve(import.meta.dirname, '../library.ts'));
  for (const name of [
    'ListState',
    'ListContext',
    'ListToolbarItem',
    'ListBulkAction',
    'ListCellItem',
    'Column',
  ]) {
    const typeLines = lines.filter((line) => line.startsWith(`type ${name}: `));
    expect(typeLines, name).toHaveLength(1);
    expect(typeLines[0], name).not.toBe(`type ${name}: ${name}`);
  }
}, 60_000);

test('a list built only from library exports renders rows and sorts', async () => {
  const listUrl = '/admin/api/admin/fields-records';
  const urls: URL[] = [];
  vi.stubGlobal(
    'fetch',
    vi.fn<typeof fetch>((input) => {
      urls.push(new URL(urlOf(input), 'http://x'));
      return Promise.resolve(json(200, readFixture<PagedList>('paged-list.fields-records')));
    }),
  );
  configureApi({ apiUrl: API_URL, csrfToken: ROOT.csrfToken, baseUrl: ROOT.config.baseUrl });
  const ListProbe = () => {
    const state = library.useLocalListState();
    const { data } = library.useList({ listUrl, state, pageSize: 20 });
    if (!data) {
      return null;
    }
    return createElement(library.ListTable, {
      title: 'Records',
      columns: [{ name: 'Title', title: 'Title', sortable: true }],
      items: data.items,
      offset: state.offset,
      sort: state.sort,
      total: data.total,
      pageSize: 20,
      onPage: (offset: number) => state.setState({ offset }),
      onSort: (sort: string) => state.setState({ sort }),
      renderActions: () => null,
    });
  };
  render(
    createElement(
      QueryClientProvider,
      { client: new QueryClient({ defaultOptions: { queries: { retry: false } } }) },
      createElement(ListProbe),
    ),
  );
  const table = await screen.findByRole('table', { name: 'Records' });
  const bodyRows = within(table)
    .getAllByRole('row')
    .filter((row) => within(row).queryAllByRole('cell').length > 0);
  expect(bodyRows.map((row) => row.textContent)).toEqual(['First record', 'Second record']);
  expect(urls[0].pathname).toBe(listUrl);
  expect(urls[0].searchParams.get('limit')).toBe('20');
  expect(urls[0].searchParams.get('offset')).toBe('0');
  expect(urls[0].searchParams.has('sort')).toBe(false);
  await userEvent.click(within(table).getByRole('button', { name: 'Title' }));
  await waitFor(() =>
    expect(urls.some((url) => url.searchParams.get('sort') === 'Title')).toBe(true),
  );
});

test('the library exports the shell own services', () => {
  expect(library.toast).toBe(toast);
  expect(library.openModal).toBe(openModal);
});

test('the library exports the shell own tree and the query helpers', () => {
  expect(library.Tree).toBe(Tree);
  expect(library.getApiUrl).toBe(getApiUrl);
  expect(library.useMutation).toBe(useMutation);
  expect(library.keepPreviousData).toBe(keepPreviousData);
});

test('the library exports the types a tree screen needs', () => {
  const lines = readExports(path.resolve(import.meta.dirname, '../library.ts'));
  for (const name of ['TreeProps', 'TreeItem', 'TreeItemNode', 'MovePosition', 'ApiRecord']) {
    const typeLines = lines.filter((line) => line.startsWith(`type ${name}: `));
    expect(typeLines, name).toHaveLength(1);
    expect(typeLines[0], name).not.toBe(`type ${name}: ${name}`);
  }
}, 60_000);

test('the library exports the shell own tree picker and API root hook', () => {
  expect(library).toHaveProperty('ApiTreePicker');
  expect(library).toHaveProperty('useApiRoot');
  expect(Reflect.get(library, 'ApiTreePicker')).toBe(ApiTreePicker);
  expect(Reflect.get(library, 'useApiRoot')).toBe(useApiRoot);
});

test('the library exports the shell own status badge', () => {
  expect(library).toHaveProperty('StatusBadge');
  expect(Reflect.get(library, 'StatusBadge')).toBe(StatusBadge);
});

test('the library exports the shell own record-less form and its props type', async () => {
  const modulePath = '../../containers/AdminShell/RecordlessForm';
  const loaded: unknown = await import(/* @vite-ignore */ modulePath);
  expect(typeof Reflect.get(library, 'RecordlessForm')).toBe('function');
  expect(Reflect.get(library, 'RecordlessForm')).toBe(
    Reflect.get(Object(loaded), 'RecordlessForm'),
  );
  const lines = readExports(path.resolve(import.meta.dirname, '../library.ts'));
  const typeLines = lines.filter((line) => line.startsWith('type RecordlessFormProps: '));
  expect(typeLines).toHaveLength(1);
  expect(typeLines[0]).not.toBe('type RecordlessFormProps: RecordlessFormProps');
  expect(typeLines[0]).toContain('submitLabel: string');
}, 60_000);

const RECORD_ACTIONS = '../../containers/AdminShell/recordActions';

test.each([
  {
    name: 'RecordActionButtons',
    modulePath: `${RECORD_ACTIONS}/RecordActionButtons`,
    exported: 'default',
  },
  { name: 'MoreOptions', modulePath: `${RECORD_ACTIONS}/MoreOptions`, exported: 'default' },
  { name: 'RecordDates', modulePath: `${RECORD_ACTIONS}/RecordDates`, exported: 'default' },
  {
    name: 'isRecordScreenActions',
    modulePath: `${RECORD_ACTIONS}/RecordScreenAction`,
    exported: 'isRecordScreenActions',
  },
  {
    name: 'useRecordOperations',
    modulePath: `${RECORD_ACTIONS}/useRecordOperations`,
    exported: 'useRecordOperations',
  },
  {
    name: 'useFollowRecord',
    modulePath: `${RECORD_ACTIONS}/useFollowRecord`,
    exported: 'useFollowRecord',
  },
  { name: 'formatDateTime', modulePath: '../../lib/formatDateTime', exported: 'formatDateTime' },
  { name: 'sectionRoute', modulePath: '../../lib/sectionRoute', exported: 'sectionRoute' },
  {
    name: 'handOverEdits',
    modulePath: '../../containers/AdminShell/form/handedOverEdits',
    exported: 'handOverEdits',
  },
  { name: 'useSubmitHold', modulePath: '../../lib/form/hooks', exported: 'useSubmitHold' },
  {
    name: 'ListPager',
    modulePath: '../../containers/AdminShell/grid/ListPager',
    exported: 'ListPager',
  },
  {
    name: 'useBatchActions',
    modulePath: '../../containers/AdminShell/grid/useBatchActions',
    exported: 'useBatchActions',
  },
  {
    name: 'sendBatch',
    modulePath: '../../containers/AdminShell/grid/useBatchActions',
    exported: 'sendBatch',
  },
  {
    name: 'useSelection',
    modulePath: '../../containers/AdminShell/grid/ListBulk',
    exported: 'useSelection',
  },
  {
    name: 'useListPoints',
    modulePath: '../../containers/AdminShell/grid/ListBulk',
    exported: 'useListPoints',
  },
  {
    name: 'ListBulkActions',
    modulePath: '../../containers/AdminShell/grid/ListBulk',
    exported: 'ListBulkActions',
  },
  {
    name: 'ListToolbarItems',
    modulePath: '../../containers/AdminShell/grid/ListBulk',
    exported: 'ListToolbarItems',
  },
  {
    name: 'useListContext',
    modulePath: '../../containers/AdminShell/grid/ListContext',
    exported: 'useListContext',
  },
  { name: 'uploadFile', modulePath: '../../lib/api/uploadFile', exported: 'uploadFile' },
  {
    name: 'RecordStatusBadge',
    modulePath: '../../components/StatusBadge/RecordStatusBadge',
    exported: 'default',
  },
  {
    name: 'resolveComponent',
    modulePath: '../../lib/modules/resolveComponent',
    exported: 'resolveComponent',
  },
  {
    name: 'createUploadQueue',
    modulePath: '../../lib/upload/uploadQueue',
    exported: 'createUploadQueue',
  },
  { name: 'UploadLines', modulePath: '../../lib/upload/UploadLines', exported: 'default' },
])('the library exports the shell own $name', async ({ name, modulePath, exported }) => {
  const loaded: unknown = await import(/* @vite-ignore */ modulePath);
  expect(typeof Reflect.get(library, name)).toBe('function');
  expect(Reflect.get(library, name)).toBe(Reflect.get(Object(loaded), exported));
});
