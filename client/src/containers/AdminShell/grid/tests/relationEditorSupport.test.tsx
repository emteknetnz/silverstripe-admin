import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { readFixture } from '../../../../contract/tests/readFixture';
import type { FormField, PagedList } from '../../../../contract/types';
import { API_URL, ROOT } from '../../../../esm/tests/shellHarness';
import { getFixtureField } from '../../../../fields/tests/fixtureField';
import { configureApi } from '../../../../lib/api/api';
import { answer, answerKey, stubApi } from '../../tests/recordHarness';
import { RelationGrid } from '../RelationGrid';

const GOLDEN_FILE = resolve(
  import.meta.dirname,
  '../../../../../../../../../jig/tests/golden/forms/security-group-edit.json',
);
const SUPPORT_FILE = resolve(import.meta.dirname, '../relation-editor-support.json');
const RELATIONS = 'form-schema.fields-record-relations';
const READ_ONLY = 'form-schema.fields-record-relations-readonly';
const ROWS_FIELD = getFixtureField('Rows', RELATIONS).field;
const TAGS_FIELD = getFixtureField('Tags', RELATIONS).field;
const ROWS_URL = '/admin/api/admin/fields-records/1/rows';
const TAGS_URL = '/admin/api/admin/fields-records/1/tags';
const ROWS_LIST = readFixture<PagedList>('paged-list.fields-rows');
const TAGS_LIST = readFixture<PagedList>('paged-list.fields-record-tags');

const withVersioned = (field: FormField, versioned: boolean): FormField => ({
  ...field,
  data: {
    ...field.data,
    relation: { ...Object(field.data?.relation), versioned },
  },
});

const PLAIN_ROWS: FormField = withVersioned(
  {
    ...ROWS_FIELD,
    data: {
      ...ROWS_FIELD.data,
      relation: { ...Object(ROWS_FIELD.data?.relation), editable: [] },
    },
  },
  true,
);

const STUB_TEXTS: Record<string, string> = {
  'ListGrid.ARCHIVE_NOT_SUPPORTED': 'Archivage pas encore pris en charge',
  'ListGrid.IMPORT_NOT_SUPPORTED': 'Importation pas encore prise en charge',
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

const readGoldenNames = () => {
  const names = new Set(readFileSync(GOLDEN_FILE, 'utf8').match(/GridField[A-Za-z_]+/g) ?? []);
  names.delete('GridFieldConfig_RelationEditor');
  return [...names].sort();
};

const readSupportMap = (): Record<string, unknown> => {
  const map: unknown = JSON.parse(readFileSync(SUPPORT_FILE, 'utf8'));
  return typeof map === 'object' && map !== null ? { ...map } : {};
};

const keysWith = (value: string) =>
  Object.entries(readSupportMap())
    .filter(([, entry]) => entry === value)
    .map(([name]) => name)
    .sort();

const markerTexts = () =>
  [...document.querySelectorAll('.unsupported-field')].map((marker) => marker.textContent?.trim());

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

test('every golden component has an entry in the relation support map', () => {
  const golden = readGoldenNames();
  expect(golden).toHaveLength(16);
  const keys = Object.keys(readSupportMap());
  expect(golden.filter((name) => !keys.includes(name))).toEqual([]);
});

test('every relation support map entry is a golden component', () => {
  const golden = readGoldenNames();
  const keys = Object.keys(readSupportMap());
  expect(keys.filter((key) => !golden.includes(key))).toEqual([]);
  expect(keys).toHaveLength(16);
});

test('every relation support map value is "supported", "dropped" or "placeholder"', () => {
  const map = readSupportMap();
  expect(typeof map).toBe('object');
  expect(map).not.toBeNull();
  expect(Array.isArray(map)).toBe(false);
  expect(
    Object.entries(map).filter(
      ([, value]) => value !== 'supported' && value !== 'dropped' && value !== 'placeholder',
    ),
  ).toEqual([]);
});

test('the relation support map holds the pinned partition', () => {
  expect(keysWith('placeholder')).toEqual(['GridFieldArchiveAction']);
  expect(keysWith('dropped')).toEqual(['GridFieldExportButton', 'GridFieldPrintButton']);
  expect(keysWith('supported')).toEqual([
    'GridFieldAddExistingAutocompleter',
    'GridFieldAddNewButton',
    'GridFieldButtonRow',
    'GridFieldDataColumns',
    'GridFieldDetailForm',
    'GridFieldEditButton',
    'GridFieldFilterHeader',
    'GridFieldGroupDeleteAction',
    'GridFieldPageCount',
    'GridFieldPaginator',
    'GridFieldSortableHeader',
    'GridFieldToolbarHeader',
    'GridField_ActionMenu',
  ]);
});

test('the grid renders one marker per placeholder, above the table, and none for a dropped entry', async () => {
  stubApi({ [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST) });
  renderGrid(withVersioned(TAGS_FIELD, true));
  await waitFor(() => expect(bodyRows()).toHaveLength(2));
  expect(markerTexts()).toEqual(['Archive is not supported yet']);
  for (const text of markerTexts()) {
    expect(text).not.toContain('GridFieldExportButton');
    expect(text).not.toContain('GridFieldPrintButton');
    expect(text).not.toContain('GridFieldImportButton');
  }
  const table = screen.getByRole('table');
  for (const marker of document.querySelectorAll('.unsupported-field')) {
    expect(marker.compareDocumentPosition(table) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
  }
});

test.each([
  {
    name: 'a read-only grid',
    field: withVersioned(getFixtureField('Tags', READ_ONLY).field, true),
    url: TAGS_URL,
    list: TAGS_LIST,
    ready: () => expect(bodyRows()).toHaveLength(2),
  },
  {
    name: 'an empty has_many list',
    field: PLAIN_ROWS,
    url: ROWS_URL,
    list: { ...ROWS_LIST, items: [], total: 0 },
    ready: () => expect(screen.getByText('No items')).toBeTruthy(),
  },
])('the markers show on $name', async ({ field, url, list, ready }) => {
  stubApi({ [answerKey('GET', url)]: answer(list) });
  renderGrid(field);
  await waitFor(ready);
  expect(markerTexts()).toEqual(['Archive is not supported yet']);
});

test('a relation grid over an unversioned child shows no marker', async () => {
  stubApi({ [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST) });
  renderGrid(withVersioned(TAGS_FIELD, false));
  await waitFor(() => expect(bodyRows()).toHaveLength(2));
  expect(document.querySelectorAll('.unsupported-field')).toHaveLength(0);
});

test('the relation marker shows the translated text of its key', async () => {
  vi.stubGlobal('ss', {
    i18n: { _t: (key: string, fallback: string) => STUB_TEXTS[key] ?? fallback },
  });
  stubApi({ [answerKey('GET', TAGS_URL)]: answer(TAGS_LIST) });
  renderGrid(withVersioned(TAGS_FIELD, true));
  await waitFor(() => expect(bodyRows()).toHaveLength(2));
  expect(markerTexts()).toEqual(['Archivage pas encore pris en charge']);
});
